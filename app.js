
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ==========================================
// 1. ПОДКЛЮЧЕНИЕ SUPABASE
// ==========================================

const SUPABASE_URL =
  "https://nyhvigbiibdlvollaiuu.supabase.co";

// Вставь сюда актуальный Publishable key из Supabase.
// Не используй secret или service_role key.
const SUPABASE_ANON_KEY =
  "sb_publishable_GfAcESfUwY_S1UPIdXaLLg_RRL1dXxl";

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


// ==========================================
// 2. СОСТОЯНИЕ ПРИЛОЖЕНИЯ
// ==========================================

const $ = id => document.getElementById(id);

const views = [
  "authView",
  "resetView",
  "newPasswordView",
  "dashboardView"
];

let mode = "login";
let busy = false;

let resetCooldownUntil = 0;
let resetCooldownTimer = null;

function isRecoveryUrl() {
  const params = new URLSearchParams(location.search);

  return (
    params.get("flow") === "recovery" ||
    new URLSearchParams(location.hash.slice(1))
      .get("type") === "recovery"
  );
}

let recoveryMode = isRecoveryUrl();


// ==========================================
// 3. ЭКРАНЫ И СООБЩЕНИЯ
// ==========================================

function showView(id) {
  views.forEach(view => {
    if ($(view)) {
      $(view).hidden = view !== id;
    }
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

  box.hidden = true;
  box.textContent = "";
  box.className = "message";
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
    if ($(id)) $(id).textContent = "";
  });
}


// ==========================================
// 4. БЛОКИРОВКА КНОПОК
// ==========================================

function setBusy(value) {
  busy = value;

  document.querySelectorAll('button[type="submit"]')
    .forEach(button => {
      if (!button.dataset.originalHTML) {
        button.dataset.originalHTML = button.innerHTML;
      }

      if (busy) {
        button.disabled = true;
        button.textContent = "Подождите…";
      } else {
        button.disabled = false;
        button.innerHTML = button.dataset.originalHTML;
      }
    });

  // Не снимаем блокировку таймера восстановления.
  if (!busy) updateResetButton();
}


// ==========================================
// 5. ТАЙМЕР ПОВТОРНОЙ ОТПРАВКИ
// ==========================================

function updateResetButton() {
  const button = $("resetForm")
    ?.querySelector('button[type="submit"]');

  if (!button) return;

  if (busy) {
    button.disabled = true;
    return;
  }

  const remaining = Math.ceil(
    (resetCooldownUntil - Date.now()) / 1000
  );

  if (remaining > 0) {
    button.disabled = true;
    button.textContent = `Повторить через ${remaining} сек.`;
  } else {
    button.disabled = false;
    button.innerHTML =
      button.dataset.originalHTML || "Отправить письмо";

    clearInterval(resetCooldownTimer);
    resetCooldownTimer = null;
  }
}

function startResetCooldown(seconds = 60) {
  resetCooldownUntil = Date.now() + seconds * 1000;

  clearInterval(resetCooldownTimer);

  updateResetButton();

  resetCooldownTimer = setInterval(
    updateResetButton,
    1000
  );
}


// ==========================================
// 6. ПРОВЕРКИ И ОШИБКИ
// ==========================================

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function ensureConfigured() {
  if (!configured || !supabase) {
    message(
      "Проверьте подключение Supabase и Publishable key.",
      "error"
    );

    return false;
  }

  return true;
}

function readableError(error) {
  const text = (
    `${error?.code || ""} ${error?.message || ""} ${error?.status || ""}`
  ).toLowerCase().replace(/[_-]+/g, " ");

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
    return "Слишком много попыток. Подождите и попробуйте позже.";
  }

  if (
    text.includes("expired") ||
    text.includes("invalid token") ||
    text.includes("otp")
  ) {
    return "Ссылка недействительна или устарела. Запросите новое письмо.";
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

  return error?.message ||
    "Не удалось выполнить операцию. Попробуйте ещё раз.";
}


// ==========================================
// 7. ВХОД И РЕГИСТРАЦИЯ
// ==========================================

function setMode(nextMode) {
  mode = nextMode;

  clearErrors();
  clearMessage();

  $("nameField").hidden = mode !== "register";
  $("confirmField").hidden = mode !== "register";
  $("passwordField").hidden = false;
  $("forgotBtn").hidden = mode !== "login";

  $("loginTab").classList.toggle(
    "active",
    mode === "login"
  );

  $("registerTab").classList.toggle(
    "active",
    mode === "register"
  );

  $("formTitle").textContent =
    mode === "login"
      ? "С возвращением"
      : "Создать аккаунт";

  $("formSubtitle").textContent =
    mode === "login"
      ? "Войдите, чтобы продолжить работу."
      : "Заполните поля, чтобы зарегистрироваться.";

  $("submitBtn").innerHTML =
    mode === "login"
      ? 'Войти <span>→</span>'
      : 'Зарегистрироваться <span>→</span>';

  $("password").autocomplete =
    mode === "login"
      ? "current-password"
      : "new-password";
}

$("loginTab").addEventListener("click", () => {
  setMode("login");
});

$("registerTab").addEventListener("click", () => {
  setMode("register");
});

$("forgotBtn").addEventListener("click", () => {
  $("resetEmail").value = $("email").value.trim();
  showView("resetView");
});

$("backToAuth").addEventListener("click", () => {
  showView("authView");
});


// ==========================================
// 8. ОБРАБОТКА ФОРМЫ ВХОДА
// ==========================================

$("authForm").addEventListener("submit", async event => {
  event.preventDefault();

  clearErrors();

  if (!ensureConfigured() || busy) return;

  const name = $("fullName").value.trim();
  const email = $("email").value.trim().toLowerCase();
  const password = $("password").value;
  const confirmation = $("confirmPassword").value;

  let valid = true;

  if (mode === "register" && name.length < 2) {
    $("nameError").textContent =
      "Введите имя (не менее 2 символов).";
    valid = false;
  }

  if (!validEmail(email)) {
    $("emailError").textContent =
      "Введите корректный адрес почты.";
    valid = false;
  }

  if (password.length < 8) {
    $("passwordError").textContent =
      "Пароль должен содержать не менее 8 символов.";
    valid = false;
  }

  if (mode === "register" && password !== confirmation) {
    $("confirmError").textContent =
      "Пароли не совпадают.";
    valid = false;
  }

  if (!valid) return;

  setBusy(true);

  try {
    if (mode === "register") {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: name
          },
          emailRedirectTo:
            `${location.origin}${location.pathname}`
        }
      });

      if (error) throw error;

      $("authForm").reset();

      message(
        "Регистрация отправлена. Проверьте почту и перейдите по ссылке подтверждения.",
        "success"
      );

    } else {
      const { data, error } =
        await supabase.auth.signInWithPassword({
          email,
          password
        });

      if (error) throw error;

      if (data.user) {
        await renderDashboard(data.user);
      }
    }

  } catch (error) {
    message(readableError(error), "error");

  } finally {
    setBusy(false);
  }
});


// ==========================================
// 9. ВОССТАНОВЛЕНИЕ ПАРОЛЯ
// ==========================================

$("resetForm").addEventListener("submit", async event => {
  event.preventDefault();

  $("resetEmailError").textContent = "";

  if (!ensureConfigured() || busy) return;

  if (Date.now() < resetCooldownUntil) {
    message(
      "Подождите перед повторной отправкой письма.",
      "error"
    );
    return;
  }

  const email =
    $("resetEmail").value.trim().toLowerCase();

  if (!validEmail(email)) {
    $("resetEmailError").textContent =
      "Введите корректный адрес почты.";
    return;
  }

  setBusy(true);

  let requestSucceeded = false;

  try {
    const redirectURL = new URL(
      location.pathname,
      location.origin
    );

    redirectURL.searchParams.set(
      "flow",
      "recovery"
    );

    const { error } =
      await supabase.auth.resetPasswordForEmail(
        email,
        {
          redirectTo: redirectURL.toString()
        }
      );

    if (error) throw error;

    requestSucceeded = true;

    message(
      "Если аккаунт существует, письмо со ссылкой для восстановления отправлено. Проверьте почту.",
      "success"
    );

  } catch (error) {
    message(readableError(error), "error");

  } finally {
    setBusy(false);

    if (requestSucceeded) {
      startResetCooldown(60);
    }
  }
});


// ==========================================
// 10. УСТАНОВКА НОВОГО ПАРОЛЯ
// ==========================================

$("newPasswordForm").addEventListener(
  "submit",
  async event => {
    event.preventDefault();

    $("newPasswordError").textContent = "";
    $("newPasswordConfirmError").textContent = "";

    if (!ensureConfigured() || busy) return;

    const password = $("newPassword").value;
    const confirmation = $("newPasswordConfirm").value;

    if (password.length < 8) {
      $("newPasswordError").textContent =
        "Минимум 8 символов.";
      return;
    }

    if (password !== confirmation) {
      $("newPasswordConfirmError").textContent =
        "Пароли не совпадают.";
      return;
    }

    setBusy(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password
      });

      if (error) throw error;

      recoveryMode = false;

      const cleanURL = new URL(location.href);
      cleanURL.searchParams.delete("flow");
      cleanURL.hash = "";

      history.replaceState(
        {},
        document.title,
        cleanURL.toString()
      );

      $("newPasswordForm").reset();

      await renderDashboard();

      message(
        "Пароль успешно изменён!",
        "success"
      );

    } catch (error) {
      message(readableError(error), "error");

    } finally {
      setBusy(false);
    }
  }
);


// ==========================================
// 11. ЛИЧНЫЙ КАБИНЕТ
// ==========================================

async function renderDashboard(user = null) {
  if (!user) {
    const { data, error } =
      await supabase.auth.getUser();

    if (error || !data.user) {
      showView("authView");
      setMode("login");
      return;
    }

    user = data.user;
  }

  $("profileEmail").textContent =
    user.email || "Не указан";

  $("profileName").textContent =
    user.user_metadata?.full_name || "Не указано";

  const displayName =
    user.user_metadata?.full_name ||
    user.email ||
    "U";

  $("avatar").textContent =
    displayName.trim().charAt(0).toUpperCase();

  $("profileVerified").textContent =
    user.email_confirmed_at
      ? "Подтверждена"
      : "Ожидает подтверждения";

  showView("dashboardView");
}


// ==========================================
// 12. ВЫХОД ИЗ АККАУНТА
// ==========================================

$("logoutBtn").addEventListener("click", async () => {
  if (!ensureConfigured() || busy) return;

  setBusy(true);

  try {
    const { error } = await supabase.auth.signOut();

    if (error) throw error;

    recoveryMode = false;

    showView("authView");
    setMode("login");

    message(
      "Вы вышли из аккаунта.",
      "success"
    );

  } catch (error) {
    message(readableError(error), "error");

  } finally {
    setBusy(false);
  }
});


// ==========================================
// 13. ОБРАБОТКА СОБЫТИЙ SUPABASE
// ==========================================

if (!configured) {
  showView("authView");

  message(
    "Проверьте подключение Supabase в app.js.",
    "error"
  );

} else {

  supabase.auth.onAuthStateChange((event, session) => {

    if (event === "PASSWORD_RECOVERY") {
      recoveryMode = true;

      showView("newPasswordView");

      message(
        "Ссылка подтверждена. Теперь придумайте новый пароль.",
        "success"
      );

      return;
    }

    if (event === "SIGNED_IN" && session?.user) {

      if (recoveryMode || isRecoveryUrl()) {
        recoveryMode = true;
        showView("newPasswordView");
      } else {
        renderDashboard(session.user);
      }

      return;
    }

    if (event === "SIGNED_OUT") {
      recoveryMode = false;

      showView("authView");
      setMode("login");
    }
  });


  // ========================================
  // 14. ПРОВЕРКА СЕССИИ ПРИ ЗАГРУЗКЕ
  // ========================================

  supabase.auth.getSession().then(({ data, error }) => {

    if (error) {
      showView("authView");
      message(readableError(error), "error");
      return;
    }

    const session = data.session;

    recoveryMode = recoveryMode || isRecoveryUrl();

    if (recoveryMode) {

      if (session?.user) {
        showView("newPasswordView");

        message(
          "Придумайте новый пароль для своего аккаунта.",
          "success"
        );

      } else {
        showView("authView");

        message(
          "Сессия восстановления не найдена. Запросите новое письмо.",
          "error"
        );
      }

      return;
    }

    if (session?.user) {
      renderDashboard(session.user);
    } else {
      showView("authView");
    }
  });
}
