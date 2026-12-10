
(function () {
  "use strict";

  const loginPanel = document.getElementById("loginPanel");
  const dashboardPanel = document.getElementById("dashboardPanel");
  const loginForm = document.getElementById("loginForm");
  const queueForm = document.getElementById("queueForm");

  const loginMessage = document.getElementById("loginMessage");
  const saveMessage = document.getElementById("saveMessage");
  const pageMessage = document.getElementById("pageMessage");

  const forgotPasswordButton = document.getElementById("forgotPasswordButton");
  const backToLoginButton = document.getElementById("backToLoginButton");
  const resetPanel = document.getElementById("resetPanel");
  const resetMessage = document.getElementById("resetMessage");
  const resetRequestForm = document.getElementById("resetRequestForm");
  const newPasswordForm = document.getElementById("newPasswordForm");

  let supabase = null;
  let currentClinic = null;
  let currentUser = null;
  let isPasswordRecovery = false;

  function showMessage(element, message, type) {
    if (!element) return;
    element.textContent = message;
    element.className = "message " + (type || "");
  }

  function setBusy(button, busy, busyText, normalText) {
    if (!button) return;
    button.disabled = busy;
    button.textContent = busy ? busyText : normalText;
  }

  function showLogin() {
    loginPanel.hidden = false;
    dashboardPanel.hidden = true;
    resetPanel.hidden = true;
  }

  function showDashboard() {
    loginPanel.hidden = true;
    dashboardPanel.hidden = false;
    resetPanel.hidden = true;
  }

  function showResetRequest() {
    loginPanel.hidden = true;
    dashboardPanel.hidden = true;
    resetPanel.hidden = false;

    resetRequestForm.hidden = false;
    newPasswordForm.hidden = true;

    resetRequestForm.reset();
    newPasswordForm.reset();

    showMessage(resetMessage, "", "");
  }

  async function loadStaffDashboard(user) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("full_name, role")
      .eq("id", user.id)
      .single();

    if (profileError) throw profileError;

    if (!profile || profile.role !== "staff") {
      throw new Error("This account is not registered as clinic staff.");
    }

    const { data: assignment, error: assignmentError } = await supabase
      .from("clinic_staff")
      .select("clinic_id, status")
      .eq("user_id", user.id)
      .eq("status", "approved")
      .limit(1)
      .maybeSingle();

    if (assignmentError) throw assignmentError;

    if (!assignment) {
      throw new Error("No approved clinic assignment was found.");
    }

    const { data: clinic, error: clinicError } = await supabase
      .from("clinics")
      .select("id, name, locality")
      .eq("id", assignment.clinic_id)
      .single();

    if (clinicError) throw clinicError;

    currentClinic = clinic;
    currentUser = user;

    document.getElementById("clinicName").textContent = clinic.name;

    document.getElementById("clinicLocality").textContent =
      clinic.locality || "Location not provided";

    await loadQueueInformation();
    showDashboard();
  }

  async function loadQueueInformation() {
    const { data, error } = await supabase
      .from("clinic_queue_current")
      .select("wait_minutes, queue_status, note")
      .eq("clinic_id", currentClinic.id)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      document.getElementById("waitMinutes").value = "";
      document.getElementById("queueStatus").value = "open";
      document.getElementById("queueNote").value = "";
      return;
    }

    document.getElementById("waitMinutes").value =
      data.wait_minutes ?? "";

    document.getElementById("queueStatus").value =
      data.queue_status || "open";

    document.getElementById("queueNote").value =
      data.note || "";
  }

  // =====================================
  // FORGOT PASSWORD
  // =====================================

  // Open forgot password screen
  forgotPasswordButton.addEventListener("click", function (event) {
    event.preventDefault();
    showResetRequest();
  });

  // Return to login
  backToLoginButton.addEventListener("click", function (event) {
    event.preventDefault();

    resetPanel.hidden = true;
    loginPanel.hidden = false;

    resetRequestForm.reset();
    newPasswordForm.reset();

    showMessage(resetMessage, "", "");
  });

  // Send password recovery email
  resetRequestForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const button = document.getElementById("resetRequestButton");
    const email = document.getElementById("resetEmail").value.trim();

    if (!email) {
      showMessage(resetMessage, "Enter your email address.", "error");
      return;
    }

    setBusy(button, true, "Sending...", "Send reset link");

    try {
      const redirectTo =
        window.location.origin + window.location.pathname;

      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: redirectTo
      });

      if (error) throw error;

      showMessage(
        resetMessage,
        "If an account exists for this email, a password recovery link has been requested. Check your inbox and spam folder.",
        "success"
      );

    } catch (error) {
      showMessage(
        resetMessage,
        error.message || "Unable to request a password reset.",
        "error"
      );

    } finally {
      setBusy(button, false, "Sending...", "Send reset link");
    }
  });

  // Update password after opening recovery link
  newPasswordForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const button = document.getElementById("newPasswordButton");
    const password = document.getElementById("newPassword").value;

    if (!password) {
      showMessage(resetMessage, "Enter your new password.", "error");
      return;
    }

    setBusy(button, true, "Updating...", "Update password");

    try {
      const { error } = await supabase.auth.updateUser({
        password: password
      });

      if (error) throw error;

      const { error: signOutError } = await supabase.auth.signOut();

      if (signOutError) throw signOutError;

      isPasswordRecovery = false;

      newPasswordForm.reset();
      newPasswordForm.hidden = true;
      resetRequestForm.hidden = true;

      showMessage(
        resetMessage,
        "Password updated successfully. You can now return to login and sign in with your new password.",
        "success"
      );

    } catch (error) {
      showMessage(
        resetMessage,
        error.message || "Unable to update the password.",
        "error"
      );

    } finally {
      setBusy(button, false, "Updating...", "Update password");
    }
  });

  // =====================================
  // STAFF LOGIN
  // =====================================

  loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const button = document.getElementById("loginButton");

    setBusy(button, true, "Signing in...", "Sign in");

    showMessage(
      loginMessage,
      "Checking your account...",
      ""
    );

    try {
      const email = document.getElementById("email").value.trim();
      const password = document.getElementById("password").value;

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email,
        password: password
      });

      if (error) throw error;

      await loadStaffDashboard(data.user);

      showMessage(loginMessage, "", "");

    } catch (error) {
      await supabase.auth.signOut();

      showLogin();

      showMessage(loginMessage, error.message, "error");

    } finally {
      setBusy(button, false, "Signing in...", "Sign in");
    }
  });

  // =====================================
  // QUEUE INFORMATION
  // =====================================

  queueForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const button = document.getElementById("saveButton");

    setBusy(button, true, "Saving...", "Save queue update");

    showMessage(saveMessage, "Saving your update...", "");

    try {
      const waitMinutes = Number(
        document.getElementById("waitMinutes").value
      );

      const queueStatus =
        document.getElementById("queueStatus").value;

      const note =
        document.getElementById("queueNote").value.trim();

      if (
        !Number.isInteger(waitMinutes) ||
        waitMinutes < 0
      ) {
        throw new Error("Enter a valid non-negative whole number.");
      }

      if (!["open", "busy", "closed"].includes(queueStatus)) {
        throw new Error("Select a valid queue status.");
      }

      const { data: existing, error: lookupError } = await supabase
        .from("clinic_queue_current")
        .select("clinic_id")
        .eq("clinic_id", currentClinic.id)
        .maybeSingle();

      if (lookupError) throw lookupError;

      const updateData = {
        clinic_id: currentClinic.id,
        wait_minutes: waitMinutes,
        queue_status: queueStatus,
        note: note
      };

      let result;

      if (existing) {
        result = await supabase
          .from("clinic_queue_current")
          .update(updateData)
          .eq("clinic_id", currentClinic.id);

      } else {
        result = await supabase
          .from("clinic_queue_current")
          .insert(updateData);
      }

      if (result.error) throw result.error;

      showMessage(
        saveMessage,
        "Queue information saved successfully.",
        "success"
      );

    } catch (error) {
      showMessage(saveMessage, error.message, "error");

    } finally {
      setBusy(button, false, "Saving...", "Save queue update");
    }
  });

  // =====================================
  // LOGOUT
  // =====================================

  document.getElementById("logoutButton")
    .addEventListener("click", async function () {

      const { error } = await supabase.auth.signOut();

      if (error) {
        showMessage(pageMessage, error.message, "error");
        return;
      }

      currentClinic = null;
      currentUser = null;

      loginForm.reset();
      queueForm.reset();

      showLogin();

      showMessage(
        loginMessage,
        "You have logged out.",
        "success"
      );
    });

  // =====================================
  // INITIALIZE SUPABASE
  // =====================================

  async function init() {
    const result = window.SevaMedsSupabase.getClient();

    if (result.error || !result.client) {
      showMessage(
        pageMessage,
        result.error?.message || "Supabase connection unavailable.",
        "error"
      );

      return;
    }

    supabase = result.client;

    // Detect password recovery
    supabase.auth.onAuthStateChange(function (event) {

      if (event === "PASSWORD_RECOVERY") {
        isPasswordRecovery = true;

        loginPanel.hidden = true;
        dashboardPanel.hidden = true;
        resetPanel.hidden = false;

        resetRequestForm.hidden = true;
        newPasswordForm.hidden = false;

        showMessage(
          resetMessage,
          "Enter your new password below.",
          "success"
        );
      }
    });

    try {
      const { data: sessionData, error } =
        await supabase.auth.getSession();

      if (error) throw error;

      if (sessionData.session && !isPasswordRecovery) {

        await loadStaffDashboard(sessionData.session.user);

      } else if (!isPasswordRecovery) {

        showLogin();
      }

    } catch (error) {

      await supabase.auth.signOut();

      showLogin();

      showMessage(pageMessage, error.message, "error");
    }
  }

  init();

})();
