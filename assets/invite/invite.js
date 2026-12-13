/*
 * "Request an invite" dialog. Any link with [data-invite] opens it; without
 * JavaScript the link's own mailto: href still works.
 *
 * The request joins the app's invitation waiting list (POST /waitlist, the
 * same list as the app's sign-up screen), so operators see it in
 * /admin/invitations and can send a code in one step. The visitor gets a
 * confirmation email.
 */
(function () {
  "use strict";

  // The one place the website names the API. Override per page with
  // <meta name="resonate-api" content="https://...">.
  var DEFAULT_API = "https://api-staging.resonate.pydes.xyz";
  var CONTACT = "contact@maya-labs.xyz";

  var ROLES = [
    ["listener", "A listener"],
    ["artist", "An artist"],
  ];

  function apiBase() {
    var meta = document.querySelector('meta[name="resonate-api"]');
    var value = (meta && meta.content) || DEFAULT_API;
    return value.replace(/\/+$/, "");
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) {
      if (key === "text") node.textContent = attrs[key];
      else node.setAttribute(key, attrs[key]);
    });
    (children || []).forEach(function (child) {
      node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    });
    return node;
  }

  function mailtoLink(text) {
    return el("a", { href: "mailto:" + CONTACT + "?subject=Resonate%20invite", text: text || CONTACT });
  }

  function field(id, labelText, optional, control, errorId) {
    var label = el("label", { for: id }, [labelText]);
    if (optional) label.appendChild(el("span", { class: "invite-optional", text: " (optional)" }));
    var children = [label, control];
    if (errorId) children.push(el("p", { class: "invite-error", id: errorId, "aria-live": "polite" }));
    return el("div", { class: "invite-field" }, children);
  }

  var dialog;
  var lastTrigger;

  function build() {
    var email = el("input", {
      id: "invite-email",
      name: "email",
      type: "email",
      autocomplete: "email",
      required: "",
      maxlength: "254",
      placeholder: "you@example.com",
      "aria-describedby": "invite-email-error",
    });
    var roleFieldset = el("fieldset", { class: "invite-choices" }, [
      el("legend", { text: "I'm joining as" }),
    ]);
    ROLES.forEach(function (r, i) {
      var input = el("input", { type: "radio", name: "kind", value: r[0], id: "invite-kind-" + r[0] });
      if (i === 0) input.checked = true;
      roleFieldset.appendChild(el("label", { for: "invite-kind-" + r[0] }, [input, " " + r[1]]));
    });
    var consent = el("input", { id: "invite-consent", type: "checkbox", required: "", "aria-describedby": "invite-consent-error" });
    var consentField = el("div", { class: "invite-field" }, [
      el("label", { class: "invite-consent", for: "invite-consent" }, [
        consent,
        el("span", { text: "Write to me at this address about my invitation. I can ask for it to be removed at any time." }),
      ]),
      el("p", { class: "invite-error", id: "invite-consent-error", "aria-live": "polite" }),
    ]);

    var status = el("p", { class: "invite-status", role: "status", "aria-live": "polite" });
    var submit = el("button", { class: "invite-submit", type: "submit", text: "Join the waiting list" });

    var form = el("form", { class: "invite-form", novalidate: "" }, [
      field("invite-email", "Email", false, email, "invite-email-error"),
      el("div", { class: "invite-field" }, [roleFieldset]),
      consentField,
      status,
      el("div", { class: "invite-actions" }, [submit]),
      el("p", { class: "invite-note" }, [
        "Press, labels or partners: write to ",
        mailtoLink(),
        ".",
      ]),
    ]);

    var close = el("button", { class: "invite-close", type: "button", "aria-label": "Close", text: "×" });
    var formView = el("div", { class: "invite-body" }, [
      el("div", { class: "invite-head" }, [el("h2", { id: "invite-title", text: "Request an invite" }), close]),
      el("p", { class: "invite-lead", id: "invite-lead", text: "Resonate is invitation-only while we finish it. Join the waiting list and we'll email you your invitation." }),
      form,
    ]);

    dialog = el("dialog", { class: "invite-dialog", "aria-labelledby": "invite-title", "aria-describedby": "invite-lead" }, [formView]);
    document.body.appendChild(dialog);

    close.addEventListener("click", function () {
      dialog.close();
    });
    // Click on the backdrop closes the dialog.
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", function () {
      if (lastTrigger && typeof lastTrigger.focus === "function") lastTrigger.focus();
    });

    function setError(input, id, message) {
      document.getElementById(id).textContent = message || "";
      input.setAttribute("aria-invalid", message ? "true" : "false");
    }

    // Clear a field's error as soon as the person edits it.
    email.addEventListener("input", function () {
      setError(email, "invite-email-error", "");
    });
    consent.addEventListener("change", function () {
      setError(consent, "invite-consent-error", "");
    });

    function validate() {
      var emailValue = email.value.trim();
      var emailError = !emailValue
        ? "Enter your email address."
        : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)
          ? ""
          : "Enter an email address like name@example.com.";
      var consentError = consent.checked ? "" : "Tick this box so we can email you your invitation.";
      setError(email, "invite-email-error", emailError);
      setError(consent, "invite-consent-error", consentError);
      if (emailError) email.focus();
      else if (consentError) consent.focus();
      return !emailError && !consentError;
    }

    function showError(text) {
      status.className = "invite-status is-error";
      status.textContent = text + " ";
      status.appendChild(document.createTextNode("You can also write to "));
      status.appendChild(mailtoLink());
      status.appendChild(document.createTextNode("."));
    }

    function showDone(receipt) {
      var done = el("div", { class: "invite-body" }, [
        el("div", { class: "invite-done" }, [
          el("div", { class: "invite-done-mark", "aria-hidden": "true", text: "✓" }),
          el("h2", { id: "invite-title", tabindex: "-1", text: "You're on the list" }),
          el("p", {
            text: receipt.confirmationEmail
              ? "Thanks! We emailed you a confirmation. Your invitation code will come to the same address. No email in a few minutes? Check your spam folder."
              : "Thanks! Your invitation code will come to this address.",
          }),
        ]),
        el("div", { class: "invite-actions", style: "justify-content:center" }, [
          (function () {
            var btn = el("button", { class: "invite-submit", type: "button", text: "Close" });
            btn.addEventListener("click", function () {
              dialog.close();
            });
            return btn;
          })(),
        ]),
      ]);
      dialog.replaceChild(done, formView);
      done.querySelector("h2").focus();
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (submit.disabled) return;
      status.className = "invite-status";
      status.textContent = "";
      if (!validate()) return;

      var checked = form.querySelector('input[name="kind"]:checked');
      var body = { email: email.value.trim(), kind: checked ? checked.value : "listener", consent: true };

      submit.disabled = true;
      submit.textContent = "Joining…";
      fetch(apiBase() + "/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
        .then(function (response) {
          return response
            .json()
            .catch(function () {
              return {};
            })
            .then(function (data) {
              if (response.ok) return showDone(data);
              var serverText = data && typeof data.message === "string" ? data.message : "";
              if (response.status === 429) {
                showError("Too many tries in a short time. Wait a minute and try again.");
              } else if (response.status === 400 && serverText) {
                showError(serverText);
              } else {
                showError("Your request could not be sent right now.");
              }
            });
        })
        .catch(function () {
          showError("Your request could not be sent right now.");
        })
        .then(function () {
          submit.disabled = false;
          submit.textContent = "Join the waiting list";
        });
    });
  }

  function open(trigger) {
    if (!dialog) build();
    lastTrigger = trigger;
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
      var first = dialog.querySelector("input:not([tabindex='-1']), button");
      if (first) first.focus();
      return true;
    }
    return false;
  }

  document.addEventListener("click", function (event) {
    var trigger = event.target.closest && event.target.closest("[data-invite]");
    if (!trigger) return;
    if (typeof HTMLDialogElement !== "function") return; // very old browser: keep the mailto link
    event.preventDefault();
    open(trigger);
  });
})();
