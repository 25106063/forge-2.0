"use client";

import { useEffect, useState } from "react";
import ProcurementWorkspace from "../procurement-workspace";

export default function WorkspacePage() {
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    const token =
      window.localStorage.getItem("access_token") || window.localStorage.getItem("token");
    if (!token) {
      window.location.replace("/");
      return;
    }
    setAuthenticated(true);
  }, []);

  if (!authenticated) {
    return <main className="pd-list-loading">Checking sign-in...</main>;
  }

  return <ProcurementWorkspace />;
}
