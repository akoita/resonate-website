/*
 * "Request an invite" dialog. Any link with [data-invite] opens it; without
 * JavaScript the link's own mailto: href still works.
 *
 * The request goes to the Resonate API's public support endpoint
 * (POST /support/requests, topic "invite"), so it lands in the operators'
 * support queue (/admin/support) and the visitor gets an emailed reference.
 */
(function () {
  "use strict";

  // The one place the website names the API. Override per page with
  // <meta name="resonate-api" content="https://...">.
  var DEFAULT_API = "https://api-staging.resonate.pydes.xyz";
  var CONTACT = "contact@maya-labs.xyz";

  var ROLES = [
    ["listener", "Listener"],
    ["artist", "Artist"],
    ["producer", "Producer or remixer"],
    ["label", "Label or manager"],
    ["partner", "Partner or investor"],
    ["press", "Press"],
    ["other", "Something else"],
  ];
  var NOTE_MAX = 1000;
  var NAME_MAX = 120;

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
    var role = el("select", { id: "invite-role", name: "role", required: "", "aria-describedby": "invite-role-error" }, [
      el("option", { value: "", text: "Choose one" }),
    ]);
    ROLES.forEach(function (r) {
      role.appendChild(el("option", { value: r[0], text: r[1] }));
    });
    var name = el("input", { id: "invite-name", name: "name", type: "text", autocomplete: "name", maxlength: String(NAME_MAX) });
    var note = el("textarea", {
      id: "invite-note",
      name: "note",
      maxlength: String(NOTE_MAX),
      placeholder: "A link to your music, what you'd like to try…",
    });
    // Honeypot: hidden from people, filled by bots; the server then stores nothing.
    var honeypot = el("div", { class: "invite-hp", "aria-hidden": "true" }, [
      el("label", { for: "invite-website", text: "Leave this empty" }),
      el("input", { id: "invite-website", name: "website", type: "text", tabindex: "-1", autocomplete: "off" }),
    ]);

    var status = el("p", { class: "invite-status", role: "status", "aria-live": "polite" });
    var submit = el("button", { class: "invite-submit", type: "submit", text: "Send request" });

    var form = el("form", { class: "invite-form", novalidate: "" }, [
      field("invite-email", "Email", false, email, "invite-email-error"),
      field("invite-role", "I'm joining as", false, role, "invite-role-error"),
      field("invite-name", "Name or artist name", true, name),
      field("invite-note", "Anything to add?", true, note),
      honeypot,
      status,
      el("div", { class: "invite-actions" }, [submit]),
      el("p", { class: "invite-note" }, [
        "We only use your address to answer this request. Prefer email? Write to ",
        mailtoLink(),
        ".",
      ]),
    ]);

    var close = el("button", { class: "invite-close", type: "button", "aria-label": "Close", text: "×" });
    var formView = el("div", { class: "invite-body" }, [
      el("div", { class: "invite-head" }, [el("h2", { id: "invite-title", text: "Request an invite" }), close]),
      el("p", { class: "invite-lead", id: "invite-lead", text: "Resonate is invitation-only while we finish it. Tell us who you are and we'll email you." }),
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
    role.addEventListener("change", function () {
      setError(role, "invite-role-error", "");
    });

    function validate() {
      var emailValue = email.value.trim();
      var emailError = !emailValue
        ? "Enter your email address."
        : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)
          ? ""
          : "Enter an email address like name@example.com.";
      var roleError = role.value ? "" : "Choose what fits you best.";
      setError(email, "invite-email-error", emailError);
      setError(role, "invite-role-error", roleError);
      if (emailError) email.focus();
      else if (roleError) role.focus();
      return !emailError && !roleError;
    }

    function message() {
      var roleLabel = role.options[role.selectedIndex].text;
      var lines = ["Joining as: " + roleLabel];
      var nameValue = name.value.trim();
      if (nameValue) lines.push("Name: " + nameValue);
      var noteValue = note.value.trim();
      if (noteValue) lines.push("", noteValue);
      lines.push("", "Sent from: " + window.location.origin + window.location.pathname);
      return lines.join("\n");
    }

    function showError(text) {
      status.className = "invite-status is-error";
      status.textContent = text + " ";
      status.appendChild(document.createTextNode("You can also write to "));
      status.appendChild(mailtoLink());
      status.appendChild(document.createTextNode("."));
    }

    function showDone(receipt) {
      var ref = String(receipt.id || "").slice(0, 8).toUpperCase();
      var done = el("div", { class: "invite-body" }, [
        el("div", { class: "invite-done" }, [
          el("div", { class: "invite-done-mark", "aria-hidden": "true", text: "✓" }),
          el("h2", { id: "invite-title", tabindex: "-1", text: "Request sent" }),
          el("p", {
            text: receipt.receiptSent
              ? "Thanks! We emailed you a confirmation. We answer every request by email, usually within a few days."
              : "Thanks! We answer every request by email, usually within a few days.",
          }),
          ref ? el("p", {}, ["Reference: ", el("span", { class: "invite-ref", text: ref })]) : null,
        ].filter(Boolean)),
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

      var body = { topic: "invite", message: message(), email: email.value.trim() };
      var hp = document.getElementById("invite-website").value;
      if (hp) body.website = hp;

      submit.disabled = true;
      submit.textContent = "Sending…";
      fetch(apiBase() + "/support/requests", {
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
                showError(serverText || "You have sent several requests already. We'll answer them soon.");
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
          submit.textContent = "Send request";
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
