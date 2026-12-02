export const contactSuccessMessage = (configured, provided) =>
  configured?.trim() ||
  provided ||
  "Thank you. Your message has been received.";
