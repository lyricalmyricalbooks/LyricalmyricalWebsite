// Every word on the link page (/links) that the owner doesn't write on a card. COPY_SCHEMA adds this group, so
// Studio › Text & labels › Link page edits them.
export const LINK_COPY = {
  group: "Link page",
  fields: [
    { key: "linkPageDescription", label: "Page description", default: "New books, open calls and where to find us.", hint: "Shown when somebody sends the link in a message." },
    { key: "linkPageOpen", label: "Big card · button", default: "Open", hint: "Used when the card has no button words of its own." },
    { key: "linkPageBooks", label: "Books · heading", default: "Books", hint: "Used when the card has no heading of its own." },
    { key: "linkPageSignupHeading", label: "Email sign-up · heading", default: "New books by email" },
    { key: "linkPageSignupText", label: "Email sign-up · line", multiline: true, default: "Hear first about books and open calls." },
    { key: "linkPageSignupPlaceholder", label: "Email sign-up · email box", default: "Your email" },
    { key: "linkPageSignupButton", label: "Email sign-up · button", default: "Join" },
    { key: "linkPageSignupSending", label: "Email sign-up · while sending", default: "Sending" },
    { key: "linkPageSignupDone", label: "Email sign-up · sent", multiline: true, default: "Almost there. Check your inbox and confirm your email to join the list." },
    { key: "linkPageSignupInvalid", label: "Email sign-up · email not right", default: "Please check the email address." },
    { key: "linkPageSignupError", label: "Email sign-up · something went wrong", default: "That didn't work. Please try again." },
    { key: "linkPageShop", label: "Link when nothing else is on the page", default: "Visit the shop" },
  ],
};
