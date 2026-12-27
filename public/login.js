// Login, cadastro e recuperação de senha (Firebase Authentication — e-mail e senha).
(function () {
  const $ = (s) => document.querySelector(s);
  const next = AF.safeNext(new URLSearchParams(location.search).get("next"), "painel.html");
  const forms = { signin: $("#form-signin"), signup: $("#form-signup"), reset: $("#form-reset") };
  const message = $("#auth-message");

  function say(text, kind) {
    message.textContent = text;
    message.className = "auth-message " + (kind || "");
    message.hidden = !text;
  }

  const headings = {
    signup: ["Crie sua conta", "Monte seu site grátis. Você só paga quando decidir publicar."],
    signin: ["Entre na sua conta", "Acesse seus sites e suas agendas."],
    reset: ["Recupere sua senha", "Informe seu e-mail para receber o link de recuperação."]
  };
  const secretFields = [...document.querySelectorAll('input[type="password"]')];
  function mask(input, visible) {
    input.type = visible ? "text" : "password";
    const button = input.parentElement.nextElementSibling;
    button.textContent = visible ? "Ocultar" : "Mostrar";
    button.setAttribute("aria-label", (visible ? "Ocultar " : "Mostrar ") + (input.id === "signup-password2" ? "confirmação de senha" : "senha"));
  }
  for (const input of secretFields) {
    const label = input.parentElement;
    const wrapper = document.createElement("div");
    wrapper.className = "secret-field";
    label.before(wrapper);
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.setAttribute("aria-controls", input.id);
    wrapper.append(label, toggle);
    mask(input, false);
    toggle.onclick = () => mask(input, input.type === "password");
  }
  function invalid(input, text) {
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-errormessage", "auth-message");
    if (input === repeat) match.textContent = "";
    (input.closest(".secret-field") || input.parentElement).after(message);
    say(text, "error");
    input.focus();
  }
  function validEmail(input) {
    if (input.validity.valid) return true;
    invalid(input, "Digite um e-mail válido, como nome@exemplo.com.");
    return false;
  }
  const password = $("#signup-password");
  const repeat = $("#signup-password2");
  function hints() {
    const enough = password.value.length >= 8;
    $("#password-hint").textContent = enough ? "✓ Mínimo de 8 caracteres atendido." : "Use pelo menos 8 caracteres.";
    $("#password-hint").classList.toggle("met", enough);
    match.textContent = !repeat.value ? "" : repeat.value === password.value ? "✓ As senhas conferem." : "As senhas ainda não conferem.";
    match.classList.toggle("met", repeat.value === password.value);
  }
  const match = document.createElement("small");
  match.id = "password-match";
  match.setAttribute("role", "status");
  repeat.closest(".secret-field").after(match);
  for (const form of Object.values(forms)) form.addEventListener("input", () => {
    form.querySelectorAll("[aria-invalid]").forEach(field => field.removeAttribute("aria-invalid"));
    say("");
    if (form === forms.signup) hints();
  });
  const tabs = [$("#tab-signin"), $("#tab-signup")];
  function show(name) {
    secretFields.forEach(field => mask(field, false));
    $("#auth-title").textContent = headings[name][0];
    document.title = headings[name][0] + " — AgendaFácil";
    $("#auth-title + .lead").textContent = headings[name][1];
    forms[name].prepend(message);
    document.querySelectorAll("[aria-invalid]").forEach(field => field.removeAttribute("aria-invalid"));
    if (name === "signup") hints();
    for (const [key, form] of Object.entries(forms)) form.hidden = key !== name;
    $(".auth-tabs").hidden = name === "reset";
    for (const tab of tabs) {
      const selected = tab.id === "tab-" + name;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    say("");
  }

  async function run(form, task) {
    const button = form.querySelector("button[type=submit]");
    const label = button.textContent;
    button.disabled = true;
    button.textContent = "Aguarde…";
    try {
      await task();
    } catch (err) {
      form.prepend(message);
      say(AF.mapAuthError(err), "error");
      message.scrollIntoView?.({ block: "nearest" });
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  }

  if (!AF.ready) {
    say("O Firebase não iniciou: " + (AF.initError || "confira public/firebase-config.js") + ".", "error");
    for (const form of Object.values(forms)) form.querySelectorAll("input,button").forEach((el) => (el.disabled = true));
    return;
  }
  show(new URLSearchParams(location.search).get("cadastro") === "1" ? "signup" : "signin");
  AF.redirectIfSignedIn(next);

  $("#tab-signin").addEventListener("click", () => show("signin"));
  $("#tab-signup").addEventListener("click", () => show("signup"));
  $(".auth-tabs").addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const target = event.key === "Home" ? tabs[0] : event.key === "End" ? tabs[1]
      : tabs.find(tab => tab !== event.target);
    target.click();
    target.focus();
  });
  $("#goto-reset").addEventListener("click", () => {
    $("#reset-email").value = $("#signin-email").value.trim();
    show("reset");
    $("#reset-email").focus();
  });
  $("#goto-signin").addEventListener("click", () => {
    const email = $("#reset-email");
    if (email.validity.valid) $("#signin-email").value = email.value.trim();
    show("signin");
    $("#signin-email").focus();
  });

  forms.signin.addEventListener("submit", (event) => {
    event.preventDefault();
    const email = $("#signin-email").value.trim();
    const password = $("#signin-password").value;
    if (!validEmail($("#signin-email"))) return;
    if (!password) return invalid($("#signin-password"), "Informe sua senha.");
    run(forms.signin, async () => {
      await AF.auth.signInWithEmailAndPassword(email, password);
      AF.go(next);
    });
  });

  forms.signup.addEventListener("submit", (event) => {
    event.preventDefault();
    const email = $("#signup-email").value.trim();
    const password = $("#signup-password").value;
    if (!validEmail($("#signup-email"))) return;
    if (password.length < 8) return invalid($("#signup-password"), "A senha precisa ter ao menos 8 caracteres.");
    if (password !== $("#signup-password2").value) return invalid(repeat, "As senhas não conferem.");
    run(forms.signup, async () => {
      const cred = await AF.auth.createUserWithEmailAndPassword(email, password);
      try {
        await cred.user.sendEmailVerification();
      } catch (err) {
        console.warn("Não foi possível enviar o e-mail de verificação agora:", err); // reenvio disponível no painel
      }
      AF.go(next);
    });
  });

  forms.reset.addEventListener("submit", (event) => {
    event.preventDefault();
    const email = $("#reset-email").value.trim();
    if (!validEmail($("#reset-email"))) return;
    run(forms.reset, async () => {
      try {
        await AF.auth.sendPasswordResetEmail(email);
      } catch (err) {
        // Não revela se o e-mail existe (evita enumeração de contas).
        if (err && err.code !== "auth/user-not-found") throw err;
      }
      forms.reset.prepend(message);
      say("Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha. Confira também o spam.", "success");
    });
  });
})();
