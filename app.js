
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://nyhvigbiibdlvollaiuu.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_GfAcESfUwY_S1UPIdXaLLg_RRL1dXxl";

const configured =
  SUPABASE_URL.startsWith("https://nyhvigbiibdlvollaiuu.supabase.co") &&
  SUPABASE_ANON_KEY.startsWith("sb_publishable_GfAcESfUwY_S1UPIdXaLLg_RRL1dXxl");

const supabase = configured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : null;

const $ = id => document.getElementById(id);

const views = [
  "authView",
  "resetView",
  "newPasswordView",
  "dashboardView"
];

let mode = "login";
let busy = false;

const params = new URLSearchParams(location.search);
const hashParams = new URLSearchParams(location.hash.slice(1));

let recoveryMode =
  params.get("flow") === "recovery" ||
  hashParams.get("type") === "recovery";

let resetUntil = 0;
let resetTimer = null;

function showView(id) {
  views.forEach(view => {
    const element = $(view);
    if (element) element.hidden = view !== id;
  });

  clearMessage();
}

function message(text, type = "info") {
  const box = $("message");
  if (!box) return;

  box.textContent = text;
  box.className = `message ${type}`;
  box.hidden = false;
}

function clearMessage() {
  const box = $("message");
  if (!box) return;

  box.textContent = "";
  box.className = "message";
  box.hidden = true;
}

function clearErrors() {
  [
    "nameError",
    "emailError",
    "passwordError",
    "confirmError",
    "resetEmailError",
    "newPasswordError",
    "newPasswordConfirmError"
  ].forEach(id => {
    const element = $(id);
    if (element) element.textContent = "";
  });
}

function setBusy(formId, value) {
  busy = value;

  const button = $(formId)?.querySelector('button[type="submit"]');
  if (!button) return;

  if (value) {
    button.dataset.originalHTML = button.innerHTML;
    button.disabled = true;
    button.textContent = "Подождите…";
  } else {
    button.disabled = false;
    button.innerHTML = button.dataset.originalHTML || button.innerHTML;
  }

  if (formId === "resetForm" && !value) {
    updateResetButton();
  }
}

function updateResetButton() {
  const button = $("resetForm")?.querySelector('button[type="submit"]');
  if (!button) return;

  const seconds = Math.ceil((resetUntil - Date.now()) / 1000);

  if (seconds > 0) {
    button.disabled = true;
    button.textContent = `Повторить через ${seconds} сек.`;
  } else {
    button.disabled = busy;
    button.innerHTML =
      button.dataset.originalHTML || "Отправить ссылку";

    clearInterval(resetTimer);
    resetTimer = null;
  }
}

function startResetTimer() {
  resetUntil = Date.now() + 60000;

  clearInterval(resetTimer);
  updateResetButton();

  resetTimer = setInterval(updateResetButton, 1000);
}

function validEmail(value) {
  return value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function readableError(error) {
  const text = `${error?.code || ""} ${error?.message || ""} ${error?.status || ""}`.toLowerCase();

  if (
    text.includes("invalid login") ||
    text.includes("invalid credentials")
  ) {
    return "Неверная почта или пароль.";
  }

  if (text.includes("email not confirmed")) {
    return "Сначала подтвердите электронную почту.";
  }

  if (
    text.includes("rate limit") ||
    text.includes("too many requests") ||
    text.includes("429")
  ) {
    return "Слишком много попыток. Попробуйте позже.";
  }

  if (
    text.includes("expired") ||
    text.includes("invalid token") ||
    text.includes("otp")
  ) {
    return "Ссылка недействительна или устарела. Запросите новую.";
  }

  if (
    text.includes("password") ||
    text.includes("weak")
  ) {
    return "Пароль не соответствует требованиям безопасности.";
  }

  if (
    text.includes("network") ||
    text.includes("fetch")
  ) {
    return "Ошибка соединения. Проверьте интернет.";
  }

  return "Не удалось выполнить операцию. Проверьте данные и попробуйте позже.";
}

function setMode(nextMode) {
  mode = nextMode;

  clearErrors();
  clearMessage();

  $("nameField").hidden = mode !== "register";
  $("confirmField").hidden = mode !== "register";
  $("passwordField").hidden = false;
  $("forgotBtn").hidden = mode !== "login";

  $("loginTab").classList.toggle("active", mode === "login");
  $("registerTab").classList.toggle("active", mode === "register");

  $("loginTab").setAttribute(
    "aria-selected",
    String(mode === "login")
  );

  $("registerTab").setAttribute(
    "aria-selected",
    String(mode === "register")
  );

  $("loginTab").tabIndex = mode === "login" ? 0 : -1;
  $("registerTab").tabIndex = mode === "register" ? 0 : -1;

  $("formTitle").textContent =
    mode === "login" ? "С возвращением" : "Создать аккаунт";

  $("formSubtitle").textContent =
    mode === "login"
      ? "Войдите, чтобы продолжить работу."
      : "Заполните поля, чтобы зарегистрироваться.";

  $("submitBtn").innerHTML =
    mode === "login"
      ? 'Войти <span>→</span>'
      : 'Зарегистрироваться <span>→</span>';

  $("password").autocomplete =
    mode === "login" ? "current-password" : "new-password";
}

$("loginTab")?.addEventListener("click", () => setMode("login"));
$("registerTab")?.addEventListener("click", () => setMode("register"));

$("forgotBtn")?.addEventListener("click", () => {
  $("resetEmail").value = $("email").value.trim();
  showView("resetView");
});

$("backToAuth")?.addEventListener("click", () => {
  showView("authView");
});

$("authForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  clearErrors();

  if (!configured || !supabase) {
    message("Проверьте подключение Supabase.", "error");
    return;
  }

  if (busy) return;

  const name = $("fullName").value.trim();
  const email = $("email").value.trim().toLowerCase();
  const password = $("password").value;
  const confirmation = $("confirmPassword").value;

  let valid = true;

  if (mode === "register" && (name.length < 2 || name.length > 60)) {
    $("nameError").textContent = "Имя должно содержать от 2 до 60 символов.";
    valid = false;
  }

  if (!validEmail(email)) {
    $("emailError").textContent = "Введите корректную почту.";
    valid = false;
  }

  if (password.length < 8) {
    $("passwordError").textContent = "Минимум 8 символов.";
    valid = false;
  }

  if (mode === "register" && password !== confirmation) {
    $("confirmError").textContent = "Пароли не совпадают.";
    valid = false;
  }

  if (!valid) return;

  setBusy("authForm", true);

  try {
    if (mode === "register") {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name },
          emailRedirectTo: location.origin + location.pathname
        }
      });

      if (error) throw error;

      $("authForm").reset();
      message(
        "Регистрация отправлена. Проверьте почту.",
        "success"
      );
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      await renderDashboard(data.user);
    }
  } catch (error) {
    message(readableError(error), "error");
  } finally {
    setBusy("authForm", false);
  }
});

$("resetForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  $("resetEmailError").textContent = "";

  if (!configured || !supabase) {
    message("Проверьте подключение Supabase.", "error");
    return;
  }

  if (busy) return;

  if (Date.now() < resetUntil) {
    message("Подождите перед повторной отправкой.", "error");
    return;
  }

  const email = $("resetEmail").value.trim().toLowerCase();

  if (!validEmail(email)) {
    $("resetEmailError").textContent = "Введите корректную почту.";
    return;
  }

  setBusy("resetForm", true);

  let success = false;

  try {
    const redirectURL = new URL(location.pathname, location.origin);
    redirectURL.searchParams.set("flow", "recovery");

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: redirectURL.toString()
    });

    if (error) throw error;

    success = true;

    message(
      "Если аккаунт существует, письмо отправлено. Проверьте почту.",
      "success"
    );
  } catch (error) {
    message(readableError(error), "error");
  } finally {
    setBusy("resetForm", false);

    if (success) {
      startResetTimer();
    }
  }
});

$("newPasswordForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  $("newPasswordError").textContent = "";
  $("newPasswordConfirmError").textContent = "";

  if (!configured || !supabase) {
    message("Проверьте подключение Supabase.", "error");
    return;
  }

  if (busy) return;

  const password = $("newPassword").value;
  const confirmation = $("newPasswordConfirm").value;

  if (password.length < 8) {
    $("newPasswordError").textContent = "Минимум 8 символов.";
    return;
  }

  if (password !== confirmation) {
    $("newPasswordConfirmError").textContent = "Пароли не совпадают.";
    return;
  }

  setBusy("newPasswordForm", true);

  try {
    const { data, error: sessionError } = await supabase.auth.getSession();

    if (sessionError) throw sessionError;

    if (!data.session) {
      throw new Error("Сессия восстановления не найдена.");
    }

    const { error } = await supabase.auth.updateUser({ password });

    if (error) throw error;

    recoveryMode = false;

    const url = new URL(location.href);
    url.searchParams.delete("flow");
    url.hash = "";

    history.replaceState({}, document.title, url.toString());

    $("newPasswordForm").reset();

    await renderDashboard();

    message("Пароль успешно изменён!", "success");
  } catch (error) {
    message(readableError(error), "error");
  } finally {
    setBusy("newPasswordForm", false);
  }
});

async function renderDashboard(user = null) {
  try {
    if (!user) {
      const { data, error } = await supabase.auth.getUser();

      if (error) throw error;

      user = data.user;
    }

    if (!user) {
      showView("authView");
      setMode("login");
      return;
    }

    $("profileEmail").textContent = user.email || "Не указан";

    $("profileName").textContent =
      user.user_metadata?.full_name || "Не указано";

    const name = user.user_metadata?.full_name || user.email || "U";

    $("avatar").textContent =
      name.trim().charAt(0).toUpperCase();

    $("profileVerified").textContent =
      user.email_confirmed_at
        ? "Подтверждена"
        : "Ожидает подтверждения";

    showView("dashboardView");
  } catch (error) {
    showView("authView");
    message(readableError(error), "error");
  }
}

$("logoutBtn")?.addEventListener("click", async () => {
  if (!configured || !supabase || busy) return;

  const button = $("logoutBtn");
  const originalText = button.innerHTML;

  busy = true;
  button.disabled = true;
  button.textContent = "Выход…";

  try {
    const { error } = await supabase.auth.signOut();

    if (error) throw error;

    recoveryMode = false;

    $("authForm")?.reset();
    $("resetForm")?.reset();
    $("newPasswordForm")?.reset();

    [
      "fullName",
      "email",
      "password",
      "confirmPassword",
      "resetEmail",
      "newPassword",
      "newPasswordConfirm"
    ].forEach(id => {
      const field = $(id);
      if (field) field.value = "";
    });

    clearErrors();
    clearMessage();

    clearInterval(resetTimer);
    resetTimer = null;
    resetUntil = 0;

    showView("authView");
    setMode("login");

    message("Вы вышли из аккаунта.", "success");

  } catch (error) {
    message(readableError(error), "error");

  } finally {
    busy = false;
    button.disabled = false;
    button.innerHTML = originalText;
  }
});

if (!configured || !supabase) {
  showView("authView");
  message("Проверьте подключение Supabase.", "error");
} else {
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      recoveryMode = true;
      showView("newPasswordView");
      message("Придумайте новый пароль.", "success");
      return;
    }

    if (event === "SIGNED_IN" && session?.user) {
      if (recoveryMode) {
        showView("newPasswordView");
      } else {
        renderDashboard(session.user);
      }
    }

    if (event === "SIGNED_OUT") {
      recoveryMode = false;

      $("authForm")?.reset();
      $("resetForm")?.reset();
      $("newPasswordForm")?.reset();

      [
        "fullName",
        "email",
        "password",
        "confirmPassword",
        "resetEmail",
        "newPassword",
        "newPasswordConfirm"
      ].forEach(id => {
        const field = $(id);
        if (field) field.value = "";
      });

      clearErrors();
      showView("authView");
      setMode("login");
    }
  });

  supabase.auth.getSession()
    .then(({ data, error }) => {
      if (error) {
        showView("authView");
        message(readableError(error), "error");
        return;
      }

      const session = data.session;

      if (recoveryMode) {
        if (session?.user) {
          showView("newPasswordView");
          message("Придумайте новый пароль.", "success");
        } else {
          showView("authView");
          message(
            "Сессия восстановления не найдена. Запросите новое письмо.",
            "error"
          );
        }
      } else if (session?.user) {
        renderDashboard(session.user);
      } else {
        showView("authView");
      }
    })
    .catch(error => {
      showView("authView");
      message(readableError(error), "error");
    });
}
