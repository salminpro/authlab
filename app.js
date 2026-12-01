
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/*
  AUTHLAB — МОДУЛЬ АУТЕНТИФИКАЦИИ

  Supabase:
  Project URL и Publishable Key предназначены для браузера.
  НИКОГДА не используйте здесь Secret или service_role key.
*/

// ==========================================
// 1. ПОДКЛЮЧЕНИЕ SUPABASE
// ==========================================

const SUPABASE_URL = "https://nyhvigbiibdlvollaiuu.supabase.co";

const SUPABASE_ANON_KEY =
  "sb_publishable_GfAcESfUwY_S1UPIdXaLLg_RRL1dXxl";

const configured =
  SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_URL.includes("ВСТАВЬТЕ") &&
  !SUPABASE_ANON_KEY.includes("ВСТАВЬТЕ");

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
// 2. ПЕРЕМЕННЫЕ И СОСТОЯНИЕ
// ==========================================

const $ = (id) => document.getElementById(id);

const views = [
  "authView",
  "resetView",
  "newPasswordView",
  "dashboardView"
];

let mode = "login";
let busy = false;

// Специальный параметр указывает,
// что пользователь восстанавливает пароль.

let recoveryMode =
  new URLSearchParams(window.location.search).get("flow") === "recovery" ||
  window.location.hash.includes("type=recovery");


// ==========================================
// 3. УПРАВЛЕНИЕ ЭКРАНАМИ
// ==========================================

function showView(id) {
  views.forEach(view => {
    $(view).hidden = view !== id;
  });

  clearMessage();
}

function message(text, type = "info") {
  const box = $("message");

  box.textContent = text;
  box.className = `message ${type}`;
  box.hidden = false;
}

function clearMessage() {
  const box = $("message");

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
    $(id).textContent = "";
  });
}

function setBusy(value) {
  busy = value;

  document.querySelectorAll("button[type=submit]").forEach(button => {
    if (value) {
      if (!button.dataset.originalHTML) {
        button.dataset.originalHTML = button.innerHTML;
      }

      button.disabled = true;
      button.textContent = "Подождите…";
    } else {
      button.disabled = false;

      if (button.dataset.originalHTML) {
        button.innerHTML = button.dataset.originalHTML;
      }
    }
  });
}


// ==========================================
// 4. ПРОВЕРКА ДАННЫХ
// ==========================================

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function ensureConfigured() {
  if (!configured) {
    message(
      "Необходимо подключить Supabase. Проверьте настройки в app.js.",
      "error"
    );

    return false;
  }

  return true;
}

function readableError(error) {
  const text = (error?.message || "").toLowerCase();

  if (
    text.includes("invalid login") ||
    text.includes("invalid credentials")
  ) {
    return "Неверная почта или пароль.";
  }

  if (text.includes("email not confirmed")) {
    return "Сначала подтвердите электронную почту.";
  }

  if (text.includes("rate limit")) {
    return "Слишком много попыток. Попробуйте позже.";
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
// 5. ПЕРЕКЛЮЧЕНИЕ ВХОДА И РЕГИСТРАЦИИ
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
// 6. РЕГИСТРАЦИЯ И ВХОД
// ==========================================

$("authForm").addEventListener("submit", async (event) => {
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
            `${window.location.origin}${window.location.pathname}`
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
// 7. ВОССТАНОВЛЕНИЕ ПАРОЛЯ
// ==========================================

$("resetForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  $("resetEmailError").textContent = "";

  if (!ensureConfigured() || busy) return;

  const email = $("resetEmail").value.trim().toLowerCase();

  if (!validEmail(email)) {
    $("resetEmailError").textContent =
      "Введите корректный адрес почты.";

    return;
  }

  setBusy(true);

  try {

    // Создаём специальный адрес возврата.
    // Он сообщает приложению, что это восстановление пароля.

    const redirectURL = new URL(
      window.location.pathname,
      window.location.origin
    );

    redirectURL.searchParams.set("flow", "recovery");

    const { error } =
      await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: redirectURL.toString()
      });

    if (error) throw error;

    message(
      "Если аккаунт существует, письмо со ссылкой для восстановления отправлено. Проверьте почту.",
      "success"
    );

  } catch (error) {

    message(readableError(error), "error");

  } finally {

    setBusy(false);

  }
});


// ==========================================
// 8. СОЗДАНИЕ НОВОГО ПАРОЛЯ
// ==========================================

$("newPasswordForm").addEventListener("submit", async (event) => {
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
      password: password
    });

    if (error) throw error;

    // Завершаем режим восстановления.

    recoveryMode = false;

    // Удаляем специальный параметр из адреса.

    const cleanURL = new URL(window.location.href);

    cleanURL.searchParams.delete("flow");
    cleanURL.hash = "";

    window.history.replaceState(
      {},
      document.title,
      cleanURL.toString()
    );

    $("newPasswordForm").reset();

    await renderDashboard();

    message(
      "Пароль успешно изменён! Теперь вы можете пользоваться аккаунтом.",
      "success"
    );

  } catch (error) {

    message(readableError(error), "error");

  } finally {

    setBusy(false);

  }
});


// ==========================================
// 9. ЛИЧНЫЙ КАБИНЕТ
// ==========================================

async function renderDashboard(user = null) {

  if (!user) {

    const { data, error } = await supabase.auth.getUser();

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
// 10. ВЫХОД ИЗ АККАУНТА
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
// 11. ОБРАБОТКА СОБЫТИЙ SUPABASE AUTH
// ==========================================

if (!configured) {

  showView("authView");

  message(
    "Демо-интерфейс загружен. Проверьте подключение Supabase в app.js.",
    "error"
  );

} else {

  supabase.auth.onAuthStateChange((event, session) => {

    // Ссылка для восстановления пароля.

    if (event === "PASSWORD_RECOVERY") {

      recoveryMode = true;

      showView("newPasswordView");

      message(
        "Ссылка подтверждена. Теперь придумайте новый пароль.",
        "success"
      );

      return;
    }

    // Вход или восстановление активной сессии.

    if (event === "SIGNED_IN" && session?.user) {

      if (recoveryMode) {

        showView("newPasswordView");

      } else {

        renderDashboard(session.user);

      }

      return;
    }

    // Выход из аккаунта.

    if (event === "SIGNED_OUT") {

      recoveryMode = false;

      showView("authView");
      setMode("login");

    }

  });


  // ========================================
  // 12. ПРОВЕРКА СУЩЕСТВУЮЩЕЙ СЕССИИ
  // ========================================

  supabase.auth.getSession().then(({ data, error }) => {

    if (error) {

      showView("authView");

      message(
        readableError(error),
        "error"
      );

      return;
    }

    const session = data.session;

    // Главное исправление:
    // при восстановлении не открываем личный кабинет.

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

    // Если это обычная сессия — открываем кабинет.

    if (session?.user) {

      renderDashboard(session.user);

    } else {

      showView("authView");

    }

  });

}
