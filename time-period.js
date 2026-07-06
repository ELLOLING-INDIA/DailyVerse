/**
 * time-period.js
 * Detects which of the four greeting/verse periods the visitor's local
 * device clock currently falls into.
 *   Morning:    05:00–11:59   Afternoon: 12:00–16:59
 *   Evening:    17:00–20:59   Night:     21:00–04:59
 */

window.DV = window.DV || {};

(function (ns) {
  "use strict";

  function getCurrentPeriod(date) {
    const d = date || new Date();
    const hour = d.getHours();
    if (hour >= 5 && hour < 12) return "morning";
    if (hour >= 12 && hour < 17) return "afternoon";
    if (hour >= 17 && hour < 21) return "evening";
    return "night";
  }

  ns.time = { getCurrentPeriod };
})(window.DV);
