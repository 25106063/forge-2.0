const Auth = {
  isLoggedIn: () => Boolean(localStorage.getItem("forge_token")),

  async signIn(path, details, onPending) {
    let data = await api(path, { method: "POST", body: details });
    if (path === "register") {
      location.href = "/login?registered=1";
      return;
    }

    if (data.request_id) {
      onPending?.();
      while (true) {
        await new Promise((resolve) => setTimeout(resolve, 5000));
        data = await api(`login-requests/${data.request_id}`);
        if (data.status === "rejected") throw new Error("Your login request was declined by the HOD.");
        if (data.token) break;
      }
    }

    localStorage.setItem("forge_token", data.token);
    location.href = data.user.is_hod || data.user.is_staff ? "/approvals" : "/";
  },

  clear() {
    localStorage.removeItem("forge_token");
    location.href = "/login";
  },

  async logout() {
    try {
      await api("logout", { method: "POST" });
    } catch (error) {
      if (error.status !== 401) return alert(error.message);
    }
    Auth.clear();
  },
};
