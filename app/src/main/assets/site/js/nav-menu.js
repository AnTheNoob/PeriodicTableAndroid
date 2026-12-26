function isMobileNav() {
  return window.matchMedia && window.matchMedia("(max-width: 768px)").matches;
}

function navMenuList(nav) {
  return nav && (nav.querySelector(":scope > ul") || nav.querySelector("ul"));
}

function submenuList(checkbox) {
  var next = checkbox && checkbox.nextElementSibling;
  return next && next.tagName === "UL" ? next : null;
}

function ensureBohrOrbitLink(nav) {
  var toolsLink = nav && nav.querySelector("#toolsLink");
  var toolsItem = toolsLink && toolsLink.parentElement;
  var submenu = toolsItem && toolsItem.querySelector(":scope > ul");
  if (!submenu || submenu.querySelector('a[href="bohr-orbit-properties.html"]')) return;

  var item = document.createElement("li");
  var link = document.createElement("a");
  link.className = "tablesList";
  link.href = "bohr-orbit-properties.html";
  link.textContent = "Bohr Orbit Properties";
  item.appendChild(link);
  submenu.appendChild(item);
}

function ensureQuantumNumbersLink(nav) {
  var tablesLink = nav && nav.querySelector("#tablesLink");
  var tablesItem = tablesLink && tablesLink.parentElement;
  var submenu = tablesItem && tablesItem.querySelector(":scope > ul");
  if (!submenu || submenu.querySelector('a[href="quantum-numbers.html"]')) return;

  var item = document.createElement("li");
  var link = document.createElement("a");
  link.className = "tablesList";
  link.href = "quantum-numbers.html";
  link.textContent = "Quantum Numbers";
  item.appendChild(link);
  submenu.appendChild(item);
}

function ensureOrganicLinks(nav) {
  var tablesLink = nav && nav.querySelector("#tablesLink");
  var submenu = tablesLink && tablesLink.parentElement && tablesLink.parentElement.querySelector(":scope > ul");
  if (!submenu) return;
  [
    ["organic-properties.html", "Organic Properties"],
    ["organic-structures.html", "Organic Structures"]
  ].forEach(function (entry) {
    if (submenu.querySelector('a[href="' + entry[0] + '"]')) return;
    var item = document.createElement("li");
    var link = document.createElement("a");
    link.className = "tablesList";
    link.href = entry[0];
    link.textContent = entry[1];
    item.appendChild(link);
    submenu.appendChild(item);
  });
}

function navBarHeight(nav) {
  if (!nav) return 52;
  if (!nav.classList.contains("nav-open") && !nav.classList.contains("nav-fixed")) {
    return Math.max(1, Math.round(nav.getBoundingClientRect().height));
  }
  var ul = navMenuList(nav);
  if (ul) {
    var top = ul.getBoundingClientRect().top - nav.getBoundingClientRect().top;
    if (top > 0) return Math.round(top);
  }
  var burger = nav.querySelector(".burger");
  return burger ? Math.max(Math.round(burger.getBoundingClientRect().height), 52) : 52;
}

function availableMenuHeight(nav) {
  var viewport = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  return Math.max(120, Math.floor(viewport - navBarHeight(nav)));
}

function cappedMenuHeight(nav, ul) {
  return Math.max(1, Math.min(ul.scrollHeight, availableMenuHeight(nav)));
}

var navScrollLocked = false;
var navLockedScrollY = 0;
var navOriginalBodyStyles = null;
var navOriginalRootStyles = null;
var navUnlockTimer = 0;

function lockNavScroll(nav, headerHeight) {
  if (!isMobileNav()) return;

  var root = document.documentElement;
  var body = document.body;
  if (navUnlockTimer) {
    clearTimeout(navUnlockTimer);
    navUnlockTimer = 0;
  }

  if (!navScrollLocked) {
    navLockedScrollY = body.scrollTop || root.scrollTop || window.scrollY || 0;
    navOriginalBodyStyles = {
      overflow: body.style.overflow,
      paddingTop: body.style.paddingTop
    };
    navOriginalRootStyles = { overflow: root.style.overflow };
  }

  headerHeight = Math.max(1, Math.round(headerHeight || navBarHeight(nav)));
  root.classList.add("nav-menu-open");
  body.classList.add("nav-menu-open");
  root.style.overflow = "hidden";
  body.style.overflow = "hidden";
  body.style.paddingTop = headerHeight + "px";
  if (nav) nav.classList.add("nav-fixed");
  navScrollLocked = true;
  body.scrollTop = navLockedScrollY;
}

function unlockNavScroll() {
  if (!navScrollLocked) return;

  var root = document.documentElement;
  var body = document.body;
  var nav = document.querySelector("nav");
  root.classList.remove("nav-menu-open");
  body.classList.remove("nav-menu-open");
  if (nav) nav.classList.remove("nav-fixed");

  if (navOriginalBodyStyles) {
    body.style.overflow = navOriginalBodyStyles.overflow;
    body.style.paddingTop = navOriginalBodyStyles.paddingTop;
  }
  if (navOriginalRootStyles) {
    root.style.overflow = navOriginalRootStyles.overflow;
  }

  navOriginalBodyStyles = null;
  navOriginalRootStyles = null;
  navScrollLocked = false;
  body.scrollTop = navLockedScrollY;
}

function scheduleNavUnlock() {
  if (navUnlockTimer) clearTimeout(navUnlockTimer);
  navUnlockTimer = setTimeout(function () {
    navUnlockTimer = 0;
    var nav = document.querySelector("nav");
    var ul = navMenuList(nav);
    if (ul && nav && !nav.classList.contains("nav-open")) ul.style.maxHeight = "0px";
    unlockNavScroll();
  }, 200);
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

function setSubmenuOpen(checkbox, open, animate) {
  var submenu = submenuList(checkbox);
  if (!submenu) return;

  if (!isMobileNav()) {
    submenu.style.maxHeight = "";
    submenu.style.opacity = "";
    submenu.style.transform = "";
    return;
  }

  if (submenu._closeTimer) {
    clearTimeout(submenu._closeTimer);
    submenu._closeTimer = 0;
  }

  if (open) {
    submenu.style.maxHeight = Math.max(submenu.scrollHeight, 1) + "px";
    return;
  }

  if (!animate) {
    submenu.style.maxHeight = "0px";
    return;
  }

  submenu._closeTimer = setTimeout(function () {
    submenu._closeTimer = 0;
    if (!checkbox.checked) submenu.style.maxHeight = "0px";
  }, 180);
}

function syncOpenMenuHeight(nav) {
  var ul = navMenuList(nav);
  if (!nav || !ul || !isMobileNav() || !nav.classList.contains("nav-open")) return;
  ul.style.maxHeight = availableMenuHeight(nav) + "px";
}

function setNavMenuOpen(open) {
  var nav = document.querySelector("nav");
  if (!nav) return;

  var ul = navMenuList(nav);
  var drop = document.getElementById("drop");
  var backdrop = ensureNavBackdrop();
  var mobile = isMobileNav();
  var burger = nav.querySelector(".burger");
  var headerHeight = Math.round(nav.getBoundingClientRect().height);

  nav.classList.toggle("nav-open", !!open);
  if (drop) drop.checked = !!open;

  if (!open) {
    document.querySelectorAll("input[id^='drop-']").forEach(function (checkbox) {
      checkbox.checked = false;
      setSubmenuOpen(checkbox, false, mobile);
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

  if (open && mobile) {
    lockNavScroll(nav, headerHeight);
  } else if (!mobile) {
    unlockNavScroll();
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
    ul.style.maxHeight = availableMenuHeight(nav) + "px";
  } else {
    scheduleNavUnlock();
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

  ensureBohrOrbitLink(nav);
  ensureQuantumNumbersLink(nav);
  ensureOrganicLinks(nav);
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

  document.querySelectorAll("input[id^='drop-']").forEach(function (checkbox) {
    setSubmenuOpen(checkbox, checkbox.checked, false);
    checkbox.addEventListener("change", function () {
      if (!isMobileNav()) return;
      setSubmenuOpen(checkbox, checkbox.checked, true);
      syncOpenMenuHeight(nav);
    });
  });

  var ul = navMenuList(nav);
  if (ul) {
    ul.addEventListener("transitionend", function (event) {
      if (event.target !== ul || event.propertyName !== "opacity") return;
      if (nav.classList.contains("nav-open") && isMobileNav()) {
        ul.style.maxHeight = availableMenuHeight(nav) + "px";
      } else if (!nav.classList.contains("nav-open")) {
        ul.style.maxHeight = "0px";
        unlockNavScroll();
      }
    });
  }

  nav.querySelectorAll("input[id^='drop-']").forEach(function (checkbox) {
    var submenu = submenuList(checkbox);
    if (!submenu) return;
    submenu.addEventListener("transitionend", function (event) {
      if (event.target !== submenu || event.propertyName !== "opacity") return;
      if (checkbox.checked && isMobileNav()) {
        submenu.style.maxHeight = Math.max(submenu.scrollHeight, 1) + "px";
      } else if (!checkbox.checked) {
        submenu.style.maxHeight = "0px";
      }
      syncOpenMenuHeight(nav);
    });
  });

  var suppressOutsideClick = false;

  function swallowEvent(event) {
    if (!suppressOutsideClick) return;
    var target = event.target;
    if (target && target.closest && target.closest("nav")) {
      suppressOutsideClick = false;
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (event.type === "click") suppressOutsideClick = false;
  }

  function outsideClose(event) {
    var target = event.target;
    if (target && target.closest && target.closest("nav")) return;
    if (!nav.classList.contains("nav-open")) return;
    suppressOutsideClick = true;
    closeNavMenu();
  }

  if (window.PointerEvent) {
    document.addEventListener("pointerdown", outsideClose, true);
  } else {
    document.addEventListener("touchstart", outsideClose, { capture: true, passive: true });
  }
  document.addEventListener("click", swallowEvent, true);
  document.addEventListener("mouseup", swallowEvent, true);
  document.addEventListener("touchend", swallowEvent, { capture: true, passive: false });

  document.addEventListener("touchmove", function (event) {
    if (!nav.classList.contains("nav-open") || !isMobileNav()) return;
    var target = event.target;
    if (target && target.closest && target.closest("nav > ul")) return;
    event.preventDefault();
  }, { capture: true, passive: false });

  document.addEventListener("wheel", function (event) {
    if (!nav.classList.contains("nav-open") || !isMobileNav()) return;
    var target = event.target;
    var menu = navMenuList(nav);
    if (menu && target && menu.contains(target)) return;
    event.preventDefault();
  }, { capture: true, passive: false });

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
      document.querySelectorAll("input[id^='drop-']").forEach(function (checkbox) {
        setSubmenuOpen(checkbox, false, false);
      });
    } else if (nav.classList.contains("nav-open") && ul) {
      ul.style.maxHeight = availableMenuHeight(nav) + "px";
    }
  });
}

function installInstantTheme() {
  if (typeof window.changeTheme !== "function" || window.changeTheme.__instantReady) return;
  var original = window.changeTheme;
  function instantTheme() {
    var root = document.documentElement;
    root.classList.add("theme-instant");
    original();
    void root.offsetHeight;
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        root.classList.remove("theme-instant");
      });
    });
  }
  instantTheme.__instantReady = true;
  window.changeTheme = instantTheme;
}

function startUi() {
  initNavMenu();
  installInstantTheme();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startUi, { once: true });
} else {
  startUi();
}
