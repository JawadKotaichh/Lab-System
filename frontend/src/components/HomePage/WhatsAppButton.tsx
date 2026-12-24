// WhatsApp's official button. Its rules do not allow changing the picture, and it only exists in English.
export default function WhatsAppButton({ href }: { href: string }) {
  return (
    <a href={href} className="home-whatsapp">
      <img src="/WhatsAppButtonGreenLarge.svg" alt="Chat on WhatsApp" width="207" height="48" />
    </a>
  );
}
