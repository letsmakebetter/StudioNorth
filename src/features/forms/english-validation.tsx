"use client";

import { useEffect } from "react";

function englishValidationMessage(control: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) {
  const { validity } = control;

  if (validity.valueMissing) return "Please complete this required field.";
  if (validity.typeMismatch && control instanceof HTMLInputElement && control.type === "email") return "Enter a valid email address.";
  if (validity.typeMismatch && control instanceof HTMLInputElement && control.type === "url") return "Enter a valid URL.";
  if (validity.tooShort) return `Enter at least ${"minLength" in control ? control.minLength : 0} characters.`;
  if (validity.tooLong) return `Use ${"maxLength" in control ? control.maxLength : 0} characters or fewer.`;
  if (validity.rangeUnderflow && control instanceof HTMLInputElement) return `Enter a value of at least ${control.min}.`;
  if (validity.rangeOverflow && control instanceof HTMLInputElement) return `Enter a value no greater than ${control.max}.`;
  if (validity.stepMismatch || validity.badInput) return "Enter a valid value.";
  if (validity.patternMismatch) return "Use the requested format.";
  return "Check this value and try again.";
}

export function EnglishValidationMessages() {
  useEffect(() => {
    function handleInvalid(event: Event) {
      const control = event.target;
      if (!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement || control instanceof HTMLTextAreaElement)) return;
      control.setCustomValidity(englishValidationMessage(control));
    }

    function clearMessage(event: Event) {
      const control = event.target;
      if (control instanceof HTMLInputElement || control instanceof HTMLSelectElement || control instanceof HTMLTextAreaElement) {
        control.setCustomValidity("");
      }
    }

    document.addEventListener("invalid", handleInvalid, true);
    document.addEventListener("input", clearMessage, true);
    document.addEventListener("change", clearMessage, true);

    return () => {
      document.removeEventListener("invalid", handleInvalid, true);
      document.removeEventListener("input", clearMessage, true);
      document.removeEventListener("change", clearMessage, true);
    };
  }, []);

  return null;
}
