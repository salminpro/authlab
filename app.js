import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/*
  1. Создайте проект Supabase.
  2. Скопируйте Project URL и anon/public key из Project Settings -> API.
  3. Вставьте их ниже. Эти два значения предназначены для браузера.
  НИКОГДА не вставляйте сюда service_role/secret key.
*/
const SUPABASE_URL = "https://nyhvigbiibdlvollaiuu.supabase.com";
const SUPABASE_ANON_KEY = "sb_publishable_GfAcESfUwY_S1UPIdXaLLg_RRL1dXxl";

const configured = SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_URL.includes("ВСТАВЬТЕ") &&
  !SUPABASE_ANON_KEY.includes("ВСТАВЬТЕ");

const supabase = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
}) : null;

const $ = (id) => document.getElementById(id);
const views = ["authView", "resetView", "newPasswordView", "dashboardView"];
let mode = "login";
let busy = false;

function showView(id) {
  views.forEach(view => $(view).hidden = view !== id);
  clearMessage();
}
function message(text, type = "info") {
  const box = $("message");
  box.textContent = text;
  box.className = `message ${type}`;
  box.hidden = false;
}
function clearMessage() {
  $("message").hidden = true;
  $("message").textContent = "";
  $("message").className = "message";
}
function clearErrors() {
  ["nameError","emailError","passwordError","confirmError","resetEmailError",
   "newPasswordError","newPasswordConfirmError"].forEach(id => $(id).textContent = "");
}
function setBusy(value) {
  busy = value;
  document.querySelectorAll("button[type=submit]").forEach(button => {
    button.disabled = value;
    button.dataset.originalText ??= button.textContent;
    button.textContent = value ? "Подождите…" : button.dataset.originalText;
  });
}
function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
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
  $("formTitle").textContent = mode === "login" ? "С возвращением" : "Создать аккаунт";
  $("formSubtitle").textContent = mode === "login" ? "Войдите, чтобы продолжить работу." : "Заполните поля, чтобы зарегистрироваться.";
  $("submitBtn").innerHTML = mode === "login" ? 'Войти <span>→</span>' : 'Зарегистрироваться <span>→</span>';
  $("password").autocomplete = mode === "login" ? "current-password" : "new-password";
}
function ensureConfigured() {
  if (!configured) {
    message("Сначала подключите Supabase: откройте app.js и укажите Project URL и anon/public key. Инструкция находится в README.md.", "error");
    return false;
  }
  return true;
}
function readableError(error) {
  const text = (error?.message || "").toLowerCase();
  if (text.includes("invalid login")) return "Неверная почта или пароль.";
  if (text.includes("password")) return "Пароль не подходит требованиям безопасности.";
  if (text.includes("rate limit")) return "Слишком много попыток. Попробуйте позже.";
  if (text.includes("network") || text.includes("fetch")) return "Нет соединения с сервером. Проверьте интернет.";
  if (text.includes("email not confirmed")) return "Сначала подтвердите электронную почту по ссылке из письма.";
  return error?.message || "Не удалось выполнить операцию. Попробуйте ещё раз.";
}

$("loginTab").addEventListener("click", () => setMode("login"));
$("registerTab").addEventListener("click", () => setMode("register"));
$("forgotBtn").addEventListener("click", () => {
  $("resetEmail").value = $("email").value.trim();
  showView("resetView");
});
$("backToAuth").addEventListener("click", () => showView("authView"));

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
    $("nameError").textContent = "Введите имя (не менее 2 символов)."; valid = false;
  }
  if (!validEmail(email)) {
    $("emailError").textContent = "Введите корректный адрес почты."; valid = false;
  }
  if (password.length < 8) {
    $("passwordError").textContent = "Пароль должен содержать не менее 8 символов."; valid = false;
  }
  if (mode === "register" && password !== confirmation) {
    $("confirmError").textContent = "Пароли не совпадают."; valid = false;
  }
  if (!valid) return;

  setBusy(true);
  try {
    if (mode === "register") {
      const { error } = await supabase.auth.signUp({
        email, password,
        options: {
          data: { full_name: name },
          emailRedirectTo: window.location.href.split("#")[0]
        }
      });
      if (error) throw error;
      message("Регистрация отправлена. Проверьте почту и перейдите по ссылке подтверждения, чтобы активировать аккаунт.", "success");
      $("authForm").reset();
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await renderDashboard();
    }
  } catch (error) {
    message(readableError(error), "error");
  } finally { setBusy(false); }
});

$("resetForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("resetEmailError").textContent = "";
  if (!ensureConfigured() || busy) return;
  const email = $("resetEmail").value.trim().toLowerCase();
  if (!validEmail(email)) { $("resetEmailError").textContent = "Введите корректный адрес почты."; return; }
  setBusy(true);
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.href.split("#")[0]
    });
    if (error) throw error;
    message("Если для этого адреса существует аккаунт, на почту придёт письмо со ссылкой для сброса пароля.", "success");
  } catch (error) { message(readableError(error), "error"); }
  finally { setBusy(false); }
});

$("newPasswordForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("newPasswordError").textContent = "";
  $("newPasswordConfirmError").textContent = "";
  if (!ensureConfigured() || busy) return;
  const password = $("newPassword").value;
  const confirmation = $("newPasswordConfirm").value;
  if (password.length < 8) { $("newPasswordError").textContent = "Минимум 8 символов."; return; }
  if (password !== confirmation) { $("newPasswordConfirmError").textContent = "Пароли не совпадают."; return; }
  setBusy(true);
  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    $("newPasswordForm").reset();
    message("Пароль успешно изменён. Теперь можно пользоваться аккаунтом.", "success");
    setTimeout(() => renderDashboard(), 900);
  } catch (error) { message(readableError(error), "error"); }
  finally { setBusy(false); }
});

async function renderDashboard() {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) { showView("authView"); return; }
  $("profileEmail").textContent = user.email || "Не указан";
  $("profileName").textContent = user.user_metadata?.full_name || "Не указано";
  $("avatar").textContent = (user.user_metadata?.full_name || user.email || "U").trim().charAt(0).toUpperCase();
  $("profileVerified").textContent = user.email_confirmed_at ? "Подтверждена" : "Ожидает подтверждения";
  showView("dashboardView");
}
$("logoutBtn").addEventListener("click", async () => {
  if (!ensureConfigured()) return;
  const { error } = await supabase.auth.signOut();
  if (error) message(readableError(error), "error");
  else { showView("authView"); setMode("login"); message("Вы вышли из аккаунта.", "success"); }
});

if (!configured) {
  showView("authView");
  message("Демо-интерфейс загружен. Для работы регистрации и входа подключите проект Supabase по инструкции в README.md.", "error");
} else {
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") showView("newPasswordView");
    else if (session?.user && event === "SIGNED_IN") renderDashboard();
    else if (event === "SIGNED_OUT") showView("authView");
  });
  supabase.auth.getSession().then(({ data: { session } }) => {
    if (session) renderDashboard();
  });
}
