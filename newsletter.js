/**
 * newsletter.js
 * Created by Akash Bill Bright — https://instagram.com/akashbillbright
 * (YouTube: https://www.youtube.com/@akashbillbright)
 * Handles the Bright Newsletter signup form: validation, sanitization,
 * spam-bot filtering (honeypot), and accessible success/error feedback.
 *
 * Submissions are POSTed directly to Formspree (https://formspree.io/f/xnjkrdgn)
 * using fetch() with the `Accept: application/json` header, which makes
 * Formspree respond with JSON instead of redirecting the browser — so this
 * stays a single-page experience with no full page reload. Nothing else is
 * needed server-side: this is a static site, and Formspree is the backend.
 *
 * Security notes:
 * - All values are sanitized and trimmed before being sent anywhere.
 * - A hidden honeypot field (`_gotcha`) catches basic form-spam bots: real
 *   visitors never see or fill it (aria-hidden + off-screen + tabindex -1),
 *   so if it arrives non-empty the submission is silently dropped.
 * - The request is aborted after 10s so a hung network can't leave the
 *   visitor stuck on a "Sending…" button forever.
 */

window.DV = window.DV || {};

(function (ns) {
  "use strict";

  const FORMSPREE_ENDPOINT = "https://formspree.io/f/xnjkrdgn";
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function sanitizeInput(value) {
    return value.replace(/[<>]/g, "").trim();
  }

  function validate(name, email, text) {
    if (!name) return text.errorNameRequired;
    if (!email) return text.errorEmailRequired;
    if (!EMAIL_PATTERN.test(email)) return text.errorEmailInvalid;
    return null;
  }

  function submitToFormspree(payload) {
    const controller = new AbortController();
    const timeoutId = setTimeout(function () {
      controller.abort();
    }, 10000);

    return fetch(FORMSPREE_ENDPOINT, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    }).finally(function () {
      clearTimeout(timeoutId);
    });
  }

  /**
   * @param {HTMLFormElement} form
   * @param {() => object} getText - returns the current language's i18n object
   * @param {(payload: {name: string, email: string}) => void} [onValidSubmit]
   *   optional extra callback fired after a confirmed, successful submission
   */
  function initNewsletterForm(form, getText, onValidSubmit) {
    const nameInput = form.querySelector("#newsletter-name");
    const emailInput = form.querySelector("#newsletter-email");
    const honeypot = form.querySelector("#newsletter-hp");
    const submitBtn = form.querySelector("#newsletter-submit");
    const feedback = form.querySelector("#newsletter-feedback");
    const dom = ns.dom;

    function setFeedback(message, kind) {
      dom.clearChildren(feedback);
      feedback.classList.remove("form-feedback--error", "form-feedback--success");
      feedback.classList.add("form-feedback--" + kind);
      feedback.appendChild(dom.createEl("p", { text: message }));
      feedback.setAttribute("role", kind === "error" ? "alert" : "status");
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      const text = getText();
      const name = sanitizeInput(nameInput.value);
      const email = sanitizeInput(emailInput.value);
      const errorMessage = validate(name, email, text);

      if (errorMessage) {
        setFeedback(errorMessage, "error");
        const invalidField = !name ? nameInput : emailInput;
        invalidField.setAttribute("aria-invalid", "true");
        invalidField.focus();
        return;
      }

      nameInput.removeAttribute("aria-invalid");
      emailInput.removeAttribute("aria-invalid");

      // Honeypot: real visitors never fill this in. If it's non-empty, a
      // bot did — pretend to succeed but never actually send anything.
      if (honeypot && honeypot.value.trim() !== "") {
        setFeedback(text.subscribeSuccess, "success");
        form.reset();
        return;
      }

      const originalBtnText = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = text.sending || originalBtnText;

      submitToFormspree({ name: name, email: email })
        .then(function (response) {
          if (!response.ok) throw new Error("Formspree request failed with status " + response.status);
          setFeedback(text.subscribeSuccess, "success");
          if (typeof onValidSubmit === "function") {
            onValidSubmit({ name: name, email: email });
          }
          form.reset();
        })
        .catch(function () {
          setFeedback(text.errorNetwork || text.errorEmailInvalid, "error");
        })
        .finally(function () {
          submitBtn.disabled = false;
          submitBtn.textContent = originalBtnText;
        });
    });

    [nameInput, emailInput].forEach(function (input) {
      input.addEventListener("input", function () {
        input.removeAttribute("aria-invalid");
      });
    });
  }

  ns.newsletter = { initNewsletterForm: initNewsletterForm };
})(window.DV);
