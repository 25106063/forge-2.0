const page = document.body.dataset.page;

function showMessage(form, text, isError = false) {
  const box = form.querySelector(".message");
  box.textContent = text;
  box.classList.toggle("error", isError);
}

function onSubmit(id, handler) {
  const form = document.getElementById(id);
  if (!form) return;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector("button");
    button.disabled = true;
    showMessage(form, "");
    try {
      await handler(Object.fromEntries(new FormData(form)), form);
    } catch (error) {
      if (page === "dashboard" && error.status === 401) return Auth.clear();
      showMessage(form, error.message, true);
    }
    button.disabled = false;
  });
}

function renderNav() {
  const nav = document.getElementById("nav");
  nav.innerHTML = Auth.isLoggedIn()
    ? '<a href="dashboard.html">Dashboard</a><button id="logout">Log out</button>'
    : '<a href="/login">Log in</a><a href="/register">Create account</a>';
  document.getElementById("logout")?.addEventListener("click", Auth.logout);
}

async function loadDashboard() {
  if (!Auth.isLoggedIn()) return location.replace("/login");
  const form = document.getElementById("profile-form");
  try {
    const user = await api("me");
    document.getElementById("greeting").textContent = `Welcome, ${user.username}`;
    document.getElementById("details").textContent =
      `${user.email}, member since ${new Date(user.date_joined).toLocaleDateString()}`;
    form.elements.bio.value = user.bio;
    form.querySelector("button").disabled = false;
  } catch (error) {
    if (error.status === 401) return Auth.clear();
    showMessage(form, error.message, true);
  }
}

renderNav();
onSubmit("login-form", (data, form) => Auth.signIn("login", data, () => {
  showMessage(form, "Login request sent. Waiting for HOD approval...");
}));
onSubmit("register-form", (data) => Auth.signIn("register", data));
onSubmit("profile-form", async (data, form) => {
  await api("me", { method: "PATCH", body: data });
  showMessage(form, "Profile saved");
});
if (page === "dashboard") loadDashboard();
