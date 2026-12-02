"use client";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  Lightbulb,
  MessageCircle,
  MessageSquareText,
  ShoppingBag,
  Send,
  X,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useToast, useToastStatus } from "@/components/shared/toast-provider";

type SupportLanguage = "en" | "fr" | "rw";
type SupportCategory =
  | "Order"
  | "Payment"
  | "Product"
  | "Merchant"
  | "Account"
  | "General";
type SuggestionType = "system" | "product";

type SupportWidgetProps = {
  language?: SupportLanguage;
  openByDefault?: boolean;
  cartCount?: number;
  onOpenCart?: () => void;
};

const copy = {
  en: {
    open: "Ask for support",
    title: "How can we help?",
    subtitle: "Answer a few quick questions.",
    chooseLanguage: "Choose your language",
    chooseCategory: "What do you need help with?",
    chooseContact: "How can support reach you?",
    askQuestion: "Tell us what you need",
    name: "Full name",
    email: "Email address",
    phone: "Phone number",
    contactHint: "Provide either email or phone.",
    subject: "Subject",
    message: "Describe your issue",
    back: "Back",
    continue: "Continue",
    send: "Send request",
    sending: "Sending…",
    success: "Your request was submitted.",
    ticket: "Ticket",
    another: "Ask another question",
    suggestionOpen: "Suggestion box",
    suggestionClose: "Close suggestion box",
    suggestionTitle: "Share your suggestion",
    suggestionSubtitle: "Help us make ILPhotoX better.",
    suggestionType: "What is your suggestion about?",
    systemSuggestion: "The system",
    productSuggestion: "A product or product idea",
    productName: "Product name or idea",
    suggestionDetails: "Tell us your suggestion",
    suggestionName: "Your name (optional)",
    suggestionEmail: "Email (optional)",
    suggestionPhone: "Phone (optional)",
    suggestionContactHint: "Leave contact details if you would like a reply.",
    sendSuggestion: "Send suggestion",
    sendingSuggestion: "Sending…",
    suggestionSuccess: "Thank you. Your suggestion was submitted.",
    anotherSuggestion: "Send another suggestion",
  },
  fr: {
    open: "Demander de l'aide",
    title: "Comment pouvons-nous aider?",
    subtitle: "Répondez à quelques questions rapides.",
    chooseLanguage: "Choisissez votre langue",
    chooseCategory: "En quoi avons-nous besoin de vous aider?",
    chooseContact: "Comment pouvons-nous vous joindre?",
    askQuestion: "Expliquez votre besoin",
    name: "Nom complet",
    email: "Adresse e-mail",
    phone: "Numéro de téléphone",
    contactHint: "Indiquez l'e-mail ou le téléphone.",
    subject: "Sujet",
    message: "Décrivez votre problème",
    back: "Retour",
    continue: "Continuer",
    send: "Envoyer",
    sending: "Envoi…",
    success: "Votre demande a été envoyée.",
    ticket: "Ticket",
    another: "Poser une autre question",
    suggestionOpen: "Boîte à suggestions",
    suggestionClose: "Fermer la boîte à suggestions",
    suggestionTitle: "Partagez votre suggestion",
    suggestionSubtitle: "Aidez-nous à améliorer ILPhotoX.",
    suggestionType: "Votre suggestion concerne quoi?",
    systemSuggestion: "Le système",
    productSuggestion: "Un produit ou une idée de produit",
    productName: "Nom du produit ou idée",
    suggestionDetails: "Décrivez votre suggestion",
    suggestionName: "Votre nom (facultatif)",
    suggestionEmail: "E-mail (facultatif)",
    suggestionPhone: "Téléphone (facultatif)",
    suggestionContactHint: "Laissez un contact si vous souhaitez une réponse.",
    sendSuggestion: "Envoyer la suggestion",
    sendingSuggestion: "Envoi…",
    suggestionSuccess: "Merci. Votre suggestion a été envoyée.",
    anotherSuggestion: "Envoyer une autre suggestion",
  },
  rw: {
    open: "Saba ubufasha",
    title: "Twagufasha dute?",
    subtitle: "Subiza ibibazo bike byihuse.",
    chooseLanguage: "Hitamo ururimi rwawe",
    chooseCategory: "Ukeneye ubufasha ku ki?",
    chooseContact: "Twakubona dute?",
    askQuestion: "Tubwire icyo ukeneye",
    name: "Izina ryuzuye",
    email: "Imeli",
    phone: "Telefoni",
    contactHint: "Shyiramo imeli cyangwa telefoni.",
    subject: "Umutwe",
    message: "Sobanura ikibazo cyawe",
    back: "Subira inyuma",
    continue: "Komeza",
    send: "Ohereza",
    sending: "Ohereza…",
    success: "Ibyo wabasabye byoherejwe.",
    ticket: "Ticket",
    another: "Baza ikindi kibazo",
    suggestionOpen: "Agasanduku k'ibitekerezo",
    suggestionClose: "Funga agasanduku k'ibitekerezo",
    suggestionTitle: "Tanga igitekerezo",
    suggestionSubtitle: "Dufashe kunoza ILPhotoX.",
    suggestionType: "Igitekerezo cyawe kirebana n'iki?",
    systemSuggestion: "Imikorere ya system",
    productSuggestion: "Igicuruzwa cyangwa igitekerezo cy'igicuruzwa",
    productName: "Izina ry'igicuruzwa cyangwa igitekerezo",
    suggestionDetails: "Sobanura igitekerezo cyawe",
    suggestionName: "Izina ryawe (si ngombwa)",
    suggestionEmail: "Imeli (si ngombwa)",
    suggestionPhone: "Telefoni (si ngombwa)",
    suggestionContactHint: "Tanga aho twakubonera niba wifuza ko tugusubiza.",
    sendSuggestion: "Ohereza igitekerezo",
    sendingSuggestion: "Kirimo koherezwa…",
    suggestionSuccess: "Murakoze. Igitekerezo cyanyu twohereje neza.",
    anotherSuggestion: "Ohereza ikindi gitekerezo",
  },
} as const;

const categories = {
  en: {
    Order: "My order",
    Payment: "Payment",
    Product: "Product",
    Merchant: "Selling / merchant",
    Account: "My account",
    General: "General question",
  },
  fr: {
    Order: "Ma commande",
    Payment: "Paiement",
    Product: "Produit",
    Merchant: "Vente / marchand",
    Account: "Mon compte",
    General: "Question générale",
  },
  rw: {
    Order: "Igihembwe cyanjye",
    Payment: "Ubwishyu",
    Product: "Igicuruzwa",
    Merchant: "Ubucuruzi",
    Account: "Konti yanjye",
    General: "Ikibazo rusange",
  },
} as const;

export default function SupportWidget({
  language: initialLanguage = "en",
  openByDefault = false,
  cartCount = 0,
  onOpenCart,
}: SupportWidgetProps) {
  const [open, setOpen] = useState(openByDefault);
  const [language, setLanguage] = useState<SupportLanguage>(initialLanguage);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [category, setCategory] = useState<SupportCategory | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");
  const [suggestionOpen, setSuggestionOpen] = useState(false);
  const [suggestionType, setSuggestionType] = useState<SuggestionType>("system");
  const [suggestionProduct, setSuggestionProduct] = useState("");
  const [suggestionName, setSuggestionName] = useState("");
  const [suggestionEmail, setSuggestionEmail] = useState("");
  const [suggestionPhone, setSuggestionPhone] = useState("");
  const [suggestionMessage, setSuggestionMessage] = useState("");
  const [suggestionBusy, setSuggestionBusy] = useState(false);
  const [suggestionError, setSuggestionError] = useState("");
  const [suggestionReference, setSuggestionReference] = useState("");
  const [support, setSupport] = useState({
    whatsappNumber: "250736494012",
    liveChatEnabled: true,
  });
  const notify = useToast();
  useToastStatus(error || suggestionError);
  const text = copy[language];

  useEffect(() => {
    let active = true;
    fetch("/api/system/support", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return null;
        const payload = (await response.json()) as
          | {
              support?: {
                whatsappNumber: string;
                liveChatEnabled: boolean;
              };
            }
          | null;
        return payload?.support ?? null;
      })
      .then((values) => {
        if (active && values) setSupport(values);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  function reset() {
    setStep(1);
    setCategory(null);
    setName("");
    setEmail("");
    setPhone("");
    setSubject("");
    setMessage("");
    setError("");
    setReference("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/support-tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email: email || undefined,
          phone: phone || undefined,
          category,
          subject,
          message,
        }),
      });
      const result = (await response.json().catch(() => null)) as
        | { ticketId?: string; error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Support request could not be sent.");
      }
      const ticketReference = result?.ticketId?.slice(-8).toUpperCase() ?? "";
      setReference(ticketReference);
      notify(
        `${text.success}${ticketReference ? ` ${text.ticket} #${ticketReference}` : ""}`,
        "success",
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Support request could not be sent.",
      );
    } finally {
      setBusy(false);
    }
  }

  function resetSuggestion() {
    setSuggestionType("system");
    setSuggestionProduct("");
    setSuggestionName("");
    setSuggestionEmail("");
    setSuggestionPhone("");
    setSuggestionMessage("");
    setSuggestionError("");
    setSuggestionReference("");
  }

  async function submitSuggestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuggestionBusy(true);
    setSuggestionError("");
    const category =
      suggestionType === "system" ? "System suggestion" : "Product suggestion";
    const productName = suggestionProduct.trim();
    const subject =
      suggestionType === "system"
        ? "Suggestion: System"
        : `Suggestion: Product - ${productName}`;
    const message =
      suggestionType === "system"
        ? suggestionMessage.trim()
        : suggestionMessage.trim();

    try {
      const response = await fetch("/api/support-tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: suggestionName.trim() || undefined,
          email: suggestionEmail.trim() || undefined,
          phone: suggestionPhone.trim() || undefined,
          category,
          productName:
            suggestionType === "product" ? productName : undefined,
          subject,
          message,
        }),
      });
      const result = (await response.json().catch(() => null)) as
        | { ticketId?: string; error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Your suggestion could not be sent.");
      }

      const ticketReference = result?.ticketId?.slice(-8).toUpperCase() ?? "";
      setSuggestionReference(ticketReference);
      notify(
        `${text.suggestionSuccess}${ticketReference ? ` ${text.ticket} #${ticketReference}` : ""}`,
        "success",
      );
    } catch (caught) {
      setSuggestionError(
        caught instanceof Error
          ? caught.message
          : "Your suggestion could not be sent.",
      );
    } finally {
      setSuggestionBusy(false);
    }
  }

  return (
    <div className="support-widget" aria-live="polite">
      {suggestionOpen && (
        <section
          aria-labelledby="support-suggestion-title"
          className="support-widget-panel support-widget-suggestion-panel"
          role="dialog"
        >
          <header className="support-widget-header">
            <span className="support-widget-avatar support-widget-suggestion-avatar" aria-hidden="true">
              <Lightbulb size={21} />
            </span>
            <div>
              <strong id="support-suggestion-title">{text.suggestionTitle}</strong>
              <small>{text.suggestionSubtitle}</small>
            </div>
            <button
              aria-label={text.suggestionClose}
              onClick={() => {
                setSuggestionError("");
                setSuggestionOpen(false);
              }}
              type="button"
            >
              <X size={18} />
            </button>
          </header>

          {suggestionReference ? (
            <div className="support-widget-success">
              <span aria-hidden="true"><Check size={28} /></span>
              <strong>{text.suggestionSuccess}</strong>
              {suggestionReference && (
                <small>{text.ticket} #{suggestionReference}</small>
              )}
              <button
                type="button"
                onClick={resetSuggestion}
              >
                {text.anotherSuggestion}
              </button>
            </div>
          ) : (
            <form
              className="support-widget-suggestion-form"
              onSubmit={submitSuggestion}
            >
              <fieldset className="support-widget-suggestion-types">
                <legend>{text.suggestionType}</legend>
                <label className={suggestionType === "system" ? "is-selected" : ""}>
                  <input
                    checked={suggestionType === "system"}
                    name="suggestion-type"
                    onChange={() => setSuggestionType("system")}
                    type="radio"
                    value="system"
                  />
                  {text.systemSuggestion}
                </label>
                <label className={suggestionType === "product" ? "is-selected" : ""}>
                  <input
                    checked={suggestionType === "product"}
                    name="suggestion-type"
                    onChange={() => setSuggestionType("product")}
                    type="radio"
                    value="product"
                  />
                  {text.productSuggestion}
                </label>
              </fieldset>

              {suggestionType === "product" && (
                <label>
                  {text.productName}
                  <input
                    maxLength={160}
                    minLength={2}
                    onChange={(event) => setSuggestionProduct(event.target.value)}
                    required
                    value={suggestionProduct}
                  />
                </label>
              )}

              <label>
                {text.suggestionDetails}
                <textarea
                  maxLength={4000}
                  minLength={10}
                  onChange={(event) => setSuggestionMessage(event.target.value)}
                  required
                  rows={4}
                  value={suggestionMessage}
                />
              </label>

              <p>{text.suggestionContactHint}</p>
              <div className="support-widget-suggestion-contact">
                <label>
                  {text.suggestionName}
                  <input
                    maxLength={100}
                    minLength={2}
                    onChange={(event) => setSuggestionName(event.target.value)}
                    value={suggestionName}
                  />
                </label>
                <label>
                  {text.suggestionEmail}
                  <input
                    maxLength={254}
                    onChange={(event) => setSuggestionEmail(event.target.value)}
                    type="email"
                    value={suggestionEmail}
                  />
                </label>
                <label>
                  {text.suggestionPhone}
                  <input
                    maxLength={32}
                    onChange={(event) => setSuggestionPhone(event.target.value)}
                    value={suggestionPhone}
                  />
                </label>
              </div>
              {suggestionError && (
                <p className="support-widget-suggestion-error" role="alert">
                  {suggestionError}
                </p>
              )}
              <button
                className="support-widget-suggestion-submit"
                disabled={suggestionBusy}
                type="submit"
              >
                <Send size={16} />
                {suggestionBusy
                  ? text.sendingSuggestion
                  : text.sendSuggestion}
              </button>
            </form>
          )}
        </section>
      )}
      {open && (
        <section
          className="support-widget-panel"
          role="dialog"
          aria-label={text.title}
        >
          <header className="support-widget-header">
            <span className="support-widget-avatar" aria-hidden="true">
              <MessageSquareText size={21} />
            </span>
            <div>
              <strong>{text.title}</strong>
              <small>{text.subtitle}</small>
            </div>
            <button
              aria-label="Close support form"
              onClick={() => {
                setError("");
                setOpen(false);
              }}
              type="button"
            >
              <X size={18} />
            </button>
          </header>

          <div className="support-widget-progress" aria-label={`Step ${step} of 4`}>
            {[1, 2, 3, 4].map((item) => (
              <span className={item <= step ? "is-active" : ""} key={item} />
            ))}
          </div>

          {reference ? (
            <div className="support-widget-success">
              <span aria-hidden="true"><Check size={28} /></span>
              <small>{text.ticket} #{reference}</small>
              <button
                type="button"
                onClick={() => {
                  reset();
                }}
              >
                {text.another}
              </button>
            </div>
          ) : (
            <>
              {step === 1 && (
                <div className="support-widget-step">
                  <h2>{text.chooseLanguage}</h2>
                  <div className="support-widget-options">
                    <button type="button" onClick={() => setLanguage("en")}>
                      <strong>English</strong>
                      {language === "en" && <Check size={17} />}
                    </button>
                    <button type="button" onClick={() => setLanguage("fr")}>
                      <strong>Français</strong>
                      {language === "fr" && <Check size={17} />}
                    </button>
                    <button type="button" onClick={() => setLanguage("rw")}>
                      <strong>Ikinyarwanda</strong>
                      {language === "rw" && <Check size={17} />}
                    </button>
                  </div>
                  <button
                    className="support-widget-next"
                    type="button"
                    onClick={() => setStep(2)}
                  >
                    {text.continue} <ArrowRight size={16} />
                  </button>
                </div>
              )}

              {step === 2 && (
                <div className="support-widget-step">
                  <h2>{text.chooseCategory}</h2>
                  <div className="support-widget-category-grid">
                    {(Object.keys(categories[language]) as SupportCategory[]).map(
                      (key) => (
                        <button
                          aria-pressed={category === key}
                          className={category === key ? "is-selected" : ""}
                          key={key}
                          type="button"
                          onClick={() => setCategory(key)}
                        >
                          {categories[language][key]}
                          {category === key && <Check size={16} />}
                        </button>
                      ),
                    )}
                  </div>
                  <div className="support-widget-actions">
                    <button type="button" onClick={() => setStep(1)}>
                      <ArrowLeft size={16} /> {text.back}
                    </button>
                    <button
                      className="support-widget-next"
                      disabled={!category}
                      type="button"
                      onClick={() => setStep(3)}
                    >
                      {text.continue} <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              )}

              {step === 3 && (
                <form
                  className="support-widget-step support-widget-contact"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!email.trim() && !phone.trim()) {
                      setError(text.contactHint);
                      return;
                    }
                    setError("");
                    setStep(4);
                  }}
                >
                  <h2>{text.chooseContact}</h2>
                  <small>{text.contactHint}</small>
                  <label>
                    {text.name}
                    <input
                      maxLength={100}
                      minLength={2}
                      onChange={(event) => setName(event.target.value)}
                      required
                      value={name}
                    />
                  </label>
                  <label>
                    {text.email}
                    <input
                      maxLength={254}
                      onChange={(event) => setEmail(event.target.value)}
                      type="email"
                      value={email}
                    />
                  </label>
                  <label>
                    {text.phone}
                    <input
                      maxLength={32}
                      onChange={(event) => setPhone(event.target.value)}
                      value={phone}
                    />
                  </label>
                  <div className="support-widget-actions">
                    <button type="button" onClick={() => setStep(2)}>
                      <ArrowLeft size={16} /> {text.back}
                    </button>
                    <button className="support-widget-next" type="submit">
                      {text.continue} <ArrowRight size={16} />
                    </button>
                  </div>
                </form>
              )}

              {step === 4 && (
                <form className="support-widget-step" onSubmit={submit}>
                  <h2>{text.askQuestion}</h2>
                  <label>
                    {text.subject}
                    <input
                      maxLength={200}
                      minLength={3}
                      onChange={(event) => setSubject(event.target.value)}
                      required
                      value={subject}
                    />
                  </label>
                  <label>
                    {text.message}
                    <textarea
                      maxLength={4000}
                      minLength={3}
                      onChange={(event) => setMessage(event.target.value)}
                      required
                      rows={5}
                      value={message}
                    />
                  </label>
                  <div className="support-widget-actions">
                    <button type="button" onClick={() => setStep(3)}>
                      <ArrowLeft size={16} /> {text.back}
                    </button>
                    <button
                      className="support-widget-next"
                      disabled={busy}
                      type="submit"
                    >
                      <Send size={16} />
                      {busy ? text.sending : text.send}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </section>
      )}
      <div
        className={`support-widget-floating-actions${suggestionOpen ? " is-suggestion-open" : ""}`}
      >
        {onOpenCart && (
          <button
            aria-label={`Open cart, ${cartCount} items`}
            className="support-widget-cart"
            onClick={() => window.location.assign("/checkout")}
            title="Open cart"
            type="button"
          >
            <ShoppingBag size={21} />
            {cartCount > 0 && (
              <span aria-label={`${cartCount} items in cart`}>
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </button>
        )}
        <button
          aria-expanded={suggestionOpen}
          aria-label={suggestionOpen ? text.suggestionClose : text.suggestionOpen}
          className="support-widget-suggestion-trigger"
          onClick={() => {
            setError("");
            setSuggestionError("");
            setOpen(false);
            setSuggestionOpen((current) => !current);
          }}
          title={text.suggestionOpen}
          type="button"
        >
          {suggestionOpen ? <X size={22} /> : <Lightbulb size={23} />}
        </button>
        {support.liveChatEnabled && (
          <a
            aria-label="Chat with us on WhatsApp"
            className="support-widget-whatsapp"
            href={`https://wa.me/${support.whatsappNumber.replace(/[^\d]/g, "")}`}
            rel="noopener noreferrer"
            target="_blank"
            title="Chat on WhatsApp"
          >
            <MessageCircle size={27} />
          </a>
        )}
        <button
          aria-expanded={open}
          aria-label={open ? "Close support chat" : text.open}
          className="support-widget-trigger"
          onClick={() => {
            setSuggestionError("");
            setSuggestionOpen(false);
            setOpen((current) => !current);
          }}
          title={text.open}
          type="button"
        >
          {open ? <X size={24} /> : <MessageSquareText size={25} />}
        </button>
      </div>
    </div>
  );
}
