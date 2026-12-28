(function (root) {
  "use strict";

  var CONSTANTS = Object.freeze({
    epsilon0: 8.8541878188e-12,
    electronMass: 9.1093837139e-31,
    elementaryCharge: 1.602176634e-19,
    planck: 6.62607015e-34,
    electronVoltJoules: 1.602176634e-19
  });

  function parsePositiveInteger(value, fieldName) {
    var text = String(value == null ? "" : value).trim();
    if (!text) return { valid: false, message: fieldName + " is required." };
    if (!/^[0-9]+$/.test(text)) {
      return { valid: false, message: fieldName + " must be a positive whole number." };
    }
    var number = Number(text);
    if (!Number.isSafeInteger(number) || number < 1) {
      return { valid: false, message: fieldName + " must be a positive whole number." };
    }
    return { valid: true, value: number };
  }

  function calculate(n, z) {
    if (!Number.isSafeInteger(n) || n < 1) throw new RangeError("n must be a positive integer.");
    if (!Number.isSafeInteger(z) || z < 1) throw new RangeError("Z must be a positive integer.");

    var epsilon0 = CONSTANTS.epsilon0;
    var electronMass = CONSTANTS.electronMass;
    var charge = CONSTANTS.elementaryCharge;
    var planck = CONSTANTS.planck;
    var radius = (epsilon0 * planck * planck / (Math.PI * electronMass * charge * charge))
      * (n * n / z);
    var velocity = (charge * charge / (2 * epsilon0 * planck)) * (z / n);
    var energy = -(electronMass * Math.pow(charge, 4)
      / (8 * epsilon0 * epsilon0 * planck * planck)) * (z * z / (n * n));
    var angularMomentum = n * planck / (2 * Math.PI);
    var frequency = (electronMass * Math.pow(charge, 4)
      / (4 * epsilon0 * epsilon0 * Math.pow(planck, 3))) * (z * z / (n * n * n));
    var values = [radius, velocity, energy, angularMomentum, frequency];
    if (!values.every(Number.isFinite)) throw new RangeError("These inputs are outside the supported numeric range.");

    return {
      n: n,
      z: z,
      radius: radius,
      velocity: velocity,
      energyJoules: energy,
      energyElectronVolts: energy / CONSTANTS.electronVoltJoules,
      angularMomentum: angularMomentum,
      frequency: frequency
    };
  }

  function parseInputs(nValue, zValue) {
    var nResult = parsePositiveInteger(nValue, "Principal quantum number n");
    if (!nResult.valid) return { valid: false, field: "n", message: nResult.message };
    var zText = String(zValue == null ? "" : zValue).trim();
    if (!zText) return { valid: true, n: nResult.value, z: 1, defaultedZ: true };
    var zResult = parsePositiveInteger(zText, "Atomic number Z");
    if (!zResult.valid) return { valid: false, field: "z", message: zResult.message };
    return { valid: true, n: nResult.value, z: zResult.value, defaultedZ: false };
  }

  function formatScientific(value) {
    if (!Number.isFinite(value)) return "—";
    if (value === 0) return "0";
    var parts = value.toExponential(3).split("e");
    var mantissa = parts[0].replace(/(\.\d*?[1-9])0+$|\.0+$/, "$1").replace(/\.$/, "");
    var exponent = String(Number(parts[1]));
    return mantissa.replace("-", "−") + " × 10<sup>" + exponent + "</sup>";
  }

  function makeCard(title, value, unit, formula, secondary) {
    var card = document.createElement("article");
    card.className = "bohr-result-card";
    var heading = document.createElement("h3");
    heading.className = "bohr-result-title";
    heading.textContent = title;
    var result = document.createElement("p");
    result.className = "bohr-result-value";
    result.innerHTML = formatScientific(value) + " " + unit;
    card.appendChild(heading);
    card.appendChild(result);
    if (secondary) {
      var extra = document.createElement("p");
      extra.className = "bohr-result-secondary";
      extra.innerHTML = formatScientific(secondary.value) + " " + secondary.unit;
      card.appendChild(extra);
    }
    var formulaText = document.createElement("p");
    formulaText.className = "bohr-formula";
    formulaText.innerHTML = formula;
    card.appendChild(formulaText);
    return card;
  }

  function init() {
    var nInput = document.getElementById("bohrN");
    var zInput = document.getElementById("bohrZ");
    var error = document.getElementById("bohrError");
    var results = document.getElementById("bohrResults");
    var usedZ = document.getElementById("bohrUsedZ");
    if (!nInput || !zInput || !error || !results || !usedZ) return;

    function clearResults() {
      results.replaceChildren();
      results.hidden = true;
      usedZ.hidden = true;
    }

    function calculateFromInputs() {
      var parsed = parseInputs(nInput.value, zInput.value);
      if (!parsed.valid) {
        clearResults();
        error.textContent = parsed.message;
        error.hidden = false;
        var invalidInput = parsed.field === "n" ? nInput : zInput;
        invalidInput.setAttribute("aria-invalid", "true");
        if (parsed.field !== "n" || nInput.value.trim()) invalidInput.focus();
        return;
      }
      nInput.removeAttribute("aria-invalid");
      zInput.removeAttribute("aria-invalid");

      try {
        var result = calculate(parsed.n, parsed.z);
        results.replaceChildren(
          makeCard("Orbit Radius", result.radius, "m", "r<sub>n</sub> = (ε<sub>0</sub>h<sup>2</sup> / πm<sub>e</sub>e<sup>2</sup>) × (n<sup>2</sup> / Z)"),
          makeCard("Electron Velocity", result.velocity, "m/s", "v<sub>n</sub> = (e<sup>2</sup> / 2ε<sub>0</sub>h) × (Z / n)"),
          makeCard("Electron Energy", result.energyJoules, "J", "E<sub>n</sub> = −(m<sub>e</sub>e<sup>4</sup> / 8ε<sub>0</sub><sup>2</sup>h<sup>2</sup>) × (Z<sup>2</sup> / n<sup>2</sup>)", {
            value: result.energyElectronVolts,
            unit: "eV"
          }),
          makeCard("Angular Momentum", result.angularMomentum, "kg·m<sup>2</sup>/s", "L<sub>n</sub> = nh / 2π = nℏ"),
          makeCard("Frequency of Revolution", result.frequency, "Hz", "f<sub>n</sub> = (m<sub>e</sub>e<sup>4</sup> / 4ε<sub>0</sub><sup>2</sup>h<sup>3</sup>) × (Z<sup>2</sup> / n<sup>3</sup>)")
        );
        results.hidden = false;
        usedZ.textContent = parsed.defaultedZ ? "Blank Z defaults to 1; calculated with Z = 1." : "Calculated with Z = " + result.z + ".";
        usedZ.hidden = false;
        error.textContent = "";
        error.hidden = true;
      } catch (calculationError) {
        clearResults();
        error.textContent = calculationError.message || "Unable to calculate these values.";
        error.hidden = false;
      }
    }

    [nInput, zInput].forEach(function (input) {
      input.addEventListener("input", function () {
        input.removeAttribute("aria-invalid");
        calculateFromInputs();
      });
    });
  }

  var api = Object.freeze({ calculate: calculate, parsePositiveInteger: parsePositiveInteger, parseInputs: parseInputs, formatScientific: formatScientific, init: init });
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) {
    root.BohrOrbitProperties = api;
    if (root.document.readyState === "loading") {
      root.document.addEventListener("DOMContentLoaded", init, { once: true });
    } else {
      init();
    }
  }
}(typeof window !== "undefined" ? window : null));
