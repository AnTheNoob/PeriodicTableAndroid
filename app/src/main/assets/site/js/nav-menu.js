function isMobileNav() {
  return window.matchMedia && window.matchMedia("(max-width: 768px)").matches;
}

function navMenuList(nav) {
  return nav && (nav.querySelector(":scope > ul") || nav.querySelector("ul"));
}

function ensureNavBackdrop() {
  var backdrop = document.getElementById("navMenuBackdrop");
  if (backdrop) return backdrop;

  backdrop = document.createElement("div");
  backdrop.id = "navMenuBackdrop";
  backdrop.className = "nav-menu-backdrop";
  backdrop.setAttribute("aria-hidden", "true");
  document.body.appendChild(backdrop);

  backdrop.addEventListener("pointerdown", function (event) {
    event.preventDefault();
    event.stopPropagation();
    closeNavMenu();
  });

  backdrop.addEventListener("click", function (event) {
    event.preventDefault();
    event.stopPropagation();
    closeNavMenu();
  });

  backdrop.addEventListener("transitionend", function (event) {
    if (event.target === backdrop && event.propertyName === "opacity") {
      backdrop.classList.remove("is-closing");
    }
  });

  return backdrop;
}

function restoreTableOpacity() {
  if (typeof setOpacity100 === "function") {
    try {
      setOpacity100();
    } catch (error) {}
  }
}

function setNavMenuOpen(open) {
  var nav = document.querySelector("nav");
  if (!nav) return;

  var ul = navMenuList(nav);
  var drop = document.getElementById("drop");
  var backdrop = ensureNavBackdrop();
  var mobile = isMobileNav();
  var burger = nav.querySelector(".burger");

  nav.classList.toggle("nav-open", !!open);
  if (drop) drop.checked = !!open;

  if (!open) {
    document.querySelectorAll("input[id^='drop-']").forEach(function (checkbox) {
      checkbox.checked = false;
    });
  }

  if (burger) {
    burger.setAttribute("aria-expanded", open ? "true" : "false");
  }

  if (backdrop) {
    if (open && mobile) {
      backdrop.classList.add("is-visible");
      backdrop.classList.remove("is-closing");
    } else {
      if (backdrop.classList.contains("is-visible")) {
        backdrop.classList.add("is-closing");
      }
      backdrop.classList.remove("is-visible");
    }
    backdrop.setAttribute("aria-hidden", open && mobile ? "false" : "true");
  }

  if (!ul) {
    if (!open) restoreTableOpacity();
    return;
  }

  if (!mobile) {
    ul.style.maxHeight = "";
    ul.style.opacity = "";
    ul.style.transform = "";
  } else if (open) {
    ul.style.maxHeight = "0px";
    ul.offsetHeight;
    ul.style.maxHeight = Math.max(ul.scrollHeight, 1) + "px";
  } else {
    ul.style.maxHeight = Math.max(ul.scrollHeight, ul.getBoundingClientRect().height, 1) + "px";
    ul.offsetHeight;
    ul.style.maxHeight = "0px";
  }

  if (!open) restoreTableOpacity();
}

function toggleMenu() {
  var nav = document.querySelector("nav");
  if (!nav) return;
  setNavMenuOpen(!nav.classList.contains("nav-open"));
}

function closeNavMenu() {
  setNavMenuOpen(false);
}

function initNavMenu() {
  var nav = document.querySelector("nav");
  if (!nav || nav.getAttribute("data-nav-ready") === "1") return;

  nav.setAttribute("data-nav-ready", "1");
  ensureNavBackdrop();

  var burger = nav.querySelector(".burger");
  if (burger) {
    burger.removeAttribute("onclick");
    burger.setAttribute("aria-expanded", "false");
    burger.setAttribute("aria-label", "Menu");
    burger.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      toggleMenu();
    });
  }

  nav.addEventListener("click", function (event) {
    if (event.target && event.target.closest && event.target.closest("a[href]")) {
      closeNavMenu();
    }
  });

  var ul = navMenuList(nav);
  if (ul) {
    ul.addEventListener("transitionend", function (event) {
      if (event.target !== ul || event.propertyName !== "max-height") return;
      if (nav.classList.contains("nav-open") && isMobileNav()) {
        ul.style.maxHeight = "none";
      }
    });
  }

  var swallowUntil = 0;

  function swallowEvent(event) {
    if (Date.now() > swallowUntil) return;
    event.preventDefault();
    event.stopPropagation();
  }

  function outsideClose(event) {
    if (!nav.classList.contains("nav-open")) return;
    var target = event.target;
    if (target && target.closest && target.closest("nav")) return;
    swallowUntil = Date.now() + 450;
    closeNavMenu();
  }

  document.addEventListener("pointerdown", outsideClose, true);
  document.addEventListener("touchstart", outsideClose, { capture: true, passive: true });
  document.addEventListener("click", swallowEvent, true);
  document.addEventListener("mouseup", swallowEvent, true);
  document.addEventListener("touchend", swallowEvent, { capture: true, passive: false });

  document.addEventListener("keydown", function (event) {
    if ((event.key === "Escape" || event.key === "Esc") && nav.classList.contains("nav-open")) {
      closeNavMenu();
    }
  });

  window.addEventListener("resize", function () {
    if (!isMobileNav()) {
      closeNavMenu();
      if (ul) {
        ul.style.maxHeight = "";
        ul.style.opacity = "";
        ul.style.transform = "";
      }
    } else if (nav.classList.contains("nav-open") && ul && ul.style.maxHeight !== "none") {
      ul.style.maxHeight = Math.max(ul.scrollHeight, 1) + "px";
    }
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initNavMenu, { once: true });
} else {
  initNavMenu();
}
