import { useEffect } from "react";

const INTERACTION_DELAY_MS = 135;
const SPARK_DELAY_BYPASS_ATTRIBUTE = "data-spark-delay-bypass";
const SPARK_DELAY_MODE_ATTRIBUTE = "data-spark-delay";

function getSparkPalette() {
  if (typeof window === "undefined") {
    return ["#dc2626", "#f97316", "#facc15"];
  }

  const computedStyle = window.getComputedStyle(document.documentElement);
  const sparkPrimaryColor =
    computedStyle.getPropertyValue("--company-spark-primary-color").trim() ||
    computedStyle.getPropertyValue("--company-accent-color").trim() ||
    "#dc2626";
  const sparkSecondaryColor =
    computedStyle.getPropertyValue("--company-spark-secondary-color").trim() ||
    "#f97316";
  const sparkTertiaryColor =
    computedStyle.getPropertyValue("--company-spark-tertiary-color").trim() ||
    computedStyle.getPropertyValue("--company-warning-color").trim() ||
    "#facc15";

  return [sparkPrimaryColor, sparkSecondaryColor, sparkTertiaryColor];
}

function createSparkBurst(x, y) {
  const burst = document.createElement("div");
  burst.className = "app-spark-burst";
  burst.style.transform = `translate(${x}px, ${y}px)`;

  const sparkCount = 12;
  const sparkPalette = getSparkPalette();

  for (let sparkIndex = 0; sparkIndex < sparkCount; sparkIndex += 1) {
    const spark = document.createElement("span");
    const angle = `${(360 / sparkCount) * sparkIndex}deg`;
    const distance = `${36 + Math.random() * 46}px`;
    const size = `${8 + Math.random() * 7}px`;
    const delay = `${Math.random() * 85}ms`;
    const color = sparkPalette[sparkIndex % sparkPalette.length];

    spark.className = "app-spark";
    spark.style.setProperty("--spark-angle", angle);
    spark.style.setProperty("--spark-distance", distance);
    spark.style.setProperty("--spark-size", size);
    spark.style.setProperty("--spark-delay", delay);
    spark.style.setProperty("--spark-color", color);

    burst.appendChild(spark);
  }

  document.body.appendChild(burst);

  window.setTimeout(() => {
    burst.remove();
  }, 1000);
}

function getInteractiveTarget(eventTarget) {
  if (!(eventTarget instanceof Element)) {
    return null;
  }

  return eventTarget.closest('button, [data-ui-button="true"]');
}

function shouldBypassDelay(interactiveTarget, event) {
  if (!interactiveTarget) {
    return true;
  }

  if (
    interactiveTarget.getAttribute(SPARK_DELAY_BYPASS_ATTRIBUTE) === "true" ||
    interactiveTarget.getAttribute(SPARK_DELAY_MODE_ATTRIBUTE) === "off"
  ) {
    return true;
  }

  if (interactiveTarget instanceof HTMLButtonElement && interactiveTarget.disabled) {
    return true;
  }

  if (interactiveTarget.getAttribute("aria-disabled") === "true") {
    return true;
  }

  if (
    event instanceof MouseEvent &&
    (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
  ) {
    return true;
  }

  return false;
}

function replayInteraction(interactiveTarget) {
  interactiveTarget.setAttribute(SPARK_DELAY_BYPASS_ATTRIBUTE, "true");
  interactiveTarget.click();

  window.setTimeout(() => {
    interactiveTarget.removeAttribute(SPARK_DELAY_BYPASS_ATTRIBUTE);
  }, 0);
}

export default function GlobalInteractionEffects() {
  useEffect(() => {
    function handlePointerDown(event) {
      const interactiveTarget = getInteractiveTarget(event.target);

      if (!interactiveTarget) {
        return;
      }

      createSparkBurst(event.clientX, event.clientY);
    }

    function handleKeyDown(event) {
      if (!(event.key === "Enter" || event.key === " ")) {
        return;
      }

      const interactiveTarget = getInteractiveTarget(event.target);

      if (!interactiveTarget) {
        return;
      }

      const targetBounds = interactiveTarget.getBoundingClientRect();
      createSparkBurst(
        targetBounds.left + targetBounds.width / 2,
        targetBounds.top + targetBounds.height / 2,
      );
    }

    function handleClick(event) {
      const interactiveTarget = getInteractiveTarget(event.target);

      if (shouldBypassDelay(interactiveTarget, event)) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();

      window.setTimeout(() => {
        if (!interactiveTarget?.isConnected) {
          return;
        }

        replayInteraction(interactiveTarget);
      }, INTERACTION_DELAY_MS);
    }

    window.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("click", handleClick, true);

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("click", handleClick, true);
    };
  }, []);

  return null;
}
