(function () {
  "use strict";

  const header = document.querySelector("#header");
  const headerToggle = document.querySelector(".header-toggle");
  if (headerToggle) {
    headerToggle.addEventListener("click", function () {
      header.classList.toggle("header-show");
      this.classList.toggle("bi-list");
      this.classList.toggle("bi-x");
    });
  }

  document.querySelectorAll("#navmenu a").forEach(function (link) {
    link.addEventListener("click", function () {
      if (header && header.classList.contains("header-show")) header.classList.remove("header-show");
    });
  });

  const scrollTop = document.querySelector(".scroll-top");
  function toggleScrollTop() {
    if (scrollTop) scrollTop.classList.toggle("active", window.scrollY > 100);
  }
  if (scrollTop) scrollTop.addEventListener("click", function (event) {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  window.addEventListener("scroll", toggleScrollTop);

  if (window.AOS) window.addEventListener("load", function () {
    AOS.init({ duration: 600, easing: "ease-in-out", once: true });
  });

  const navLinks = document.querySelectorAll("#navmenu a[href^='#']");
  function navScrollSpy() {
    const position = window.scrollY + 220;
    navLinks.forEach(function (link) {
      const section = document.querySelector(link.hash);
      if (!section) return;
      if (position >= section.offsetTop && position <= section.offsetTop + section.offsetHeight) {
        navLinks.forEach(function (item) { item.classList.remove("active"); });
        link.classList.add("active");
      }
    });
  }
  window.addEventListener("scroll", navScrollSpy);

  const preloader = document.querySelector("#preloader");
  window.addEventListener("load", function () {
    toggleScrollTop();
    navScrollSpy();
    if (preloader) preloader.remove();
  });
  const year = document.querySelector("#year");
  if (year) year.textContent = new Date().getFullYear();

  function applyTranslations(language) {
    const translations = window.TRANSLATIONS[language] || window.TRANSLATIONS.en;
    document.documentElement.lang = language === "sw" ? "sw" : "en";
    document.querySelectorAll("[data-i18n]").forEach(function (element) {
      const key = element.getAttribute("data-i18n");
      if (translations[key]) element.textContent = translations[key];
    });
    document.querySelectorAll(".language-option").forEach(function (button) {
      button.classList.toggle("active", button.dataset.language === language);
    });
    localStorage.setItem("snapfolio-language", language);
  }

  document.querySelectorAll(".language-option").forEach(function (button) {
    button.addEventListener("click", function () { applyTranslations(this.dataset.language); });
  });
  applyTranslations(localStorage.getItem("snapfolio-language") || "en");

  const form = document.querySelector("#contact-form");
  const status = document.querySelector("#form-status");
  if (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      status.className = "form-status";
      status.textContent = "";
      const language = document.documentElement.lang === "sw" ? "sw" : "en";
      if (!form.checkValidity()) {
        status.className = "form-status error";
        status.textContent = language === "sw"
          ? "Tafadhali jaza sehemu zote za lazima kwa usahihi."
          : "Please complete all required fields correctly.";
        form.reportValidity();
        return;
      }
      status.textContent = language === "sw" ? "Inatuma..." : "Sending...";
      fetch(form.action, { method: "POST", body: new FormData(form), headers: { "Accept": "application/json" } })
        .then(function (response) {
          return response.text().then(function (text) {
            return { response: response, text: text };
          });
        })
        .then(function (result) {
          if (result.response.ok) {
            status.className = "form-status success";
            status.textContent = language === "sw"
              ? "Ujumbe umetumwa. Asante!"
              : "Your message has been sent. Thank you!";
            form.reset();
          } else {
            throw new Error(result.text || "Delivery failed");
          }
        })
        .catch(function () {
          status.className = "form-status error";
          status.textContent = language === "sw"
            ? "Ujumbe haukuweza kutumwa. Tuma kwa barua pepe au WhatsApp."
            : "The message could not be sent. Please use email or WhatsApp.";
        });
    });
  }
})();
