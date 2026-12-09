/**
 * What can be edited in the admin: the fields of every section type and every site setting.
 *
 * The admin builds its forms from these definitions, and the server checks every save against
 * them. Fields that exist in the stored data but are not listed here (e.g. an old option no
 * longer used by the design) are kept untouched when saving.
 *
 * Text format used everywhere: a blank line starts a new paragraph, a single line break is kept.
 */

export type Field =
  | { kind: "text"; key: string; label: string; help?: string; max?: number }
  | { kind: "textarea"; key: string; label: string; help?: string; max?: number; rows?: number }
  | { kind: "link"; key: string; label: string; help?: string }
  | { kind: "image"; key: string; label: string; help?: string }
  | { kind: "select"; key: string; label: string; help?: string; options: { value: string; label: string }[] }
  | { kind: "boolean"; key: string; label: string; help?: string; default?: boolean }
  /** A place for a map: an address, coordinates or a Google Maps link. The admin shows a live map preview. */
  | { kind: "map"; key: string; label: string; help?: string }
  | { kind: "number"; key: string; label: string; help?: string; min?: number; max?: number }
  | { kind: "group"; key: string; label: string; help?: string; fields: Field[] }
  | { kind: "list"; key: string; label: string; help?: string; itemLabel: string; fields: Field[]; max?: number }
  | { kind: "stringList"; key: string; label: string; help?: string; itemLabel: string; max?: number };

const text = (key: string, label: string, help?: string): Field => ({ kind: "text", key, label, help });
const area = (key: string, label: string, help?: string, rows = 5): Field => ({ kind: "textarea", key, label, help, rows });
const link = (key: string, label: string, help?: string): Field => ({ kind: "link", key, label, help });
const image = (key: string, label: string, help?: string): Field => ({ kind: "image", key, label, help });
const MAP_HELP = "Paste an address, coordinates (e.g. 25.2854, 51.5310) or a Google Maps link (in Google Maps: Share → Copy link).";
const PARAS = "Leave an empty line between paragraphs.";
const LINK_HELP = "A page on this site (e.g. /about/), a full web address (https://…), mailto:… or tel:…. Leave empty for plain text.";

const buttonStyle: Field = { kind: "select", key: "buttonStyle", label: "Button style", options: [{ value: "solid", label: "Filled" }, { value: "outline", label: "Outline" }] };

export type SectionType = { label: string; description: string; fields: Field[] };

export const SECTION_TYPES: Record<string, SectionType> = {
  heroSlider: {
    label: "Photo slider (top of Home)",
    description: "The large changing photos at the top of the Home page.",
    fields: [{ kind: "list", key: "slides", label: "Slides", itemLabel: "Slide", max: 12, fields: [image("image", "Photo"), text("title", "Caption (optional)", "Shown small on the photo; leave empty for none.")] }],
  },
  intro: {
    label: "Intro statement",
    description: "Small label, big statement and buttons. Shown inside the photo slider when it comes right after it.",
    fields: [
      text("eyebrow", "Small label"),
      area("heading", "Big statement", undefined, 3),
      { kind: "list", key: "buttons", label: "Buttons", itemLabel: "Button", max: 3, fields: [
        text("text", "Button text"), link("link", "Button link", LINK_HELP),
        { kind: "select", key: "style", label: "Style", options: [{ value: "primary", label: "Filled" }, { value: "secondary", label: "Outline" }] },
      ] },
    ],
  },
  textBand: { label: "Text band", description: "A short sentence. Shown inside the photo slider when it comes right after the intro.", fields: [area("text", "Text", undefined, 3)] },
  affiliations: {
    label: "Affiliation cards",
    description: "The “Affiliated to” cards.",
    fields: [{ kind: "list", key: "cards", label: "Cards", itemLabel: "Card", max: 6, fields: [image("image", "Logo"), text("label", "Small label"), text("title", "Name"), text("buttonText", "Link text"), link("buttonLink", "Link", LINK_HELP)] }],
  },
  imageText: {
    label: "Photo with text",
    description: "A photo beside a heading, text and an optional button.",
    fields: [
      image("image", "Photo"),
      { kind: "select", key: "imagePosition", label: "Photo position", options: [{ value: "left", label: "Left" }, { value: "right", label: "Right" }] },
      text("eyebrow", "Small label"), text("title", "Heading"), area("text", "Text", PARAS, 8),
      text("buttonText", "Button text"), link("buttonLink", "Button link", LINK_HELP), buttonStyle,
    ],
  },
  featureCards: {
    label: "Feature cards (Why join)",
    description: "Heading, quote and numbered cards.",
    fields: [
      text("eyebrow", "Small label"), area("title", "Heading", undefined, 2), text("quote", "Quote"),
      { kind: "list", key: "cards", label: "Cards", itemLabel: "Card", max: 12, fields: [image("icon", "Icon"), text("title", "Title"), area("text", "Text", undefined, 3), text("linkText", "Link text"), link("link", "Link", LINK_HELP)] },
    ],
  },
  imageBanner: { label: "Image banner", description: "A wide clickable image (e.g. sponsor).", fields: [image("image", "Image"), link("link", "Link", LINK_HELP)] },
  newsList: {
    label: "Latest news",
    description: "Shows the newest published articles from “News & Articles”. Shown only when at least one article is published.",
    fields: [
      text("eyebrow", "Small label"), text("title", "Heading"), area("text", "Text", undefined, 2),
      text("buttonText", "Button text"), link("buttonLink", "Button link", LINK_HELP),
      { kind: "number", key: "count", label: "How many articles", min: 1, max: 12 },
    ],
  },
  pageBanner: {
    label: "Page banner",
    description: "The banner at the top of a page: title over a photo.",
    fields: [text("title", "Title"), image("backgroundImage", "Banner photo", "Leave empty for a plain light blue banner.")],
  },
  pageHeader: {
    label: "Page header",
    description: "Small label, heading and a photo. At the top of a page it shows the title with a wide photo strip below.",
    fields: [
      text("eyebrow", "Small label"), text("title", "Heading"), image("backgroundImage", "Photo", "Leave empty to show the title area only."),
      { kind: "select", key: "focus", label: "Photo focus point", help: "Which part of the photo stays in view in the wide strip, so faces aren't cut off.", options: [{ value: "top", label: "Top" }, { value: "center", label: "Centre" }, { value: "bottom", label: "Bottom" }] },
    ],
  },
  richText: { label: "Text", description: "A heading (optional) and paragraphs of text.", fields: [text("title", "Heading (optional)"), area("text", "Text", PARAS, 10)] },
  visionMission: {
    label: "Vision & Mission",
    description: "Two cards: Vision (text) and Mission (list of points).",
    fields: [
      { kind: "group", key: "vision", label: "Vision", fields: [image("icon", "Icon"), text("title", "Heading"), image("image", "Photo"), area("text", "Text", undefined, 3)] },
      { kind: "group", key: "mission", label: "Mission", fields: [image("icon", "Icon"), text("title", "Heading"), image("image", "Photo"), { kind: "stringList", key: "lines", label: "Points", itemLabel: "Point", max: 12 }] },
    ],
  },
  teamGroup: {
    label: "Team members",
    description: "A heading and people with photo, name and role.",
    fields: [text("title", "Heading"), { kind: "list", key: "members", label: "People", itemLabel: "Person", max: 60, fields: [image("photo", "Photo"), text("name", "Name"), text("role", "Role (optional)"), link("link", "Profile link (optional)", LINK_HELP), text("email", "Email (optional)")] }],
  },
  photoGrid: {
    label: "Photo gallery",
    description: "A grid of photos that open full screen when clicked.",
    fields: [text("title", "Heading"), { kind: "list", key: "photos", label: "Photos", itemLabel: "Photo", max: 200, fields: [image("image", "Photo"), text("caption", "Caption (optional)")] }],
  },
  albumGrid: {
    label: "Album cards",
    description: "Cards that open an album page.",
    fields: [text("title", "Heading"), { kind: "list", key: "albums", label: "Albums", itemLabel: "Album", max: 40, fields: [
      text("album", "Album page address", "The album page's address, e.g. portfolio/wpd-2017"), image("cover", "Cover photo"), text("title", "Title"), text("label", "Small label"), text("buttonText", "Button text"),
    ] }],
  },
  contactInfo: {
    label: "Contact boxes",
    description: "Boxes with contact details. A box with “Show map” on is shown wide, with its map beside it.",
    fields: [
      text("mapButtonText", "Map button text", "The button under the map."),
      { kind: "list", key: "boxes", label: "Boxes", itemLabel: "Box", max: 6, fields: [
      { kind: "select", key: "icon", label: "Icon", options: [{ value: "mail", label: "Envelope" }, { value: "phone", label: "Phone" }, { value: "map-pin", label: "Map pin" }, { value: "share", label: "Share" }] },
      text("title", "Heading"), text("text", "Text (optional)"),
      { kind: "list", key: "items", label: "Lines", itemLabel: "Line", max: 6, fields: [text("text", "Text"), link("link", "Link", LINK_HELP)] },
      { kind: "boolean", key: "showSocial", label: "Show the social media icons" },
      { kind: "boolean", key: "showMap", label: "Show map", help: "Shows this box wide, with the map beside it (below it on phones)." },
      { kind: "map", key: "mapLocation", label: "Map location", help: MAP_HELP },
    ] }],
  },
  contactForm: {
    label: "Contact form",
    description: "The message form. Messages arrive in “Messages” and by email.",
    fields: [
      text("title", "Heading"), text("namePlaceholder", "Name field"), text("emailPlaceholder", "Email field"), text("phonePlaceholder", "Phone field"),
      text("companyPlaceholder", "Company field"), text("messagePlaceholder", "Message field"),
      text("consentText", "Tick-box text", "Leave empty to hide the tick box."), text("buttonText", "Send button"),
      text("callLabel", "Call box label"), text("callPhone", "Call box phone number"), link("callLink", "Call box link", "e.g. tel:+97412345678"),
    ],
  },
  locations: {
    label: "Office locations",
    description: "Heading, office details and the map.",
    fields: [
      text("eyebrow", "Small label"), text("title", "Heading"),
      text("mapButtonText", "Map button text", "The button under the map."),
      { kind: "list", key: "offices", label: "Offices", itemLabel: "Office", max: 12, fields: [
        text("name", "Office name"), text("email", "Email"), link("emailLink", "Email link", "e.g. mailto:info@ipfq.qa"),
        text("phone", "Phone"), link("phoneLink", "Phone link", "e.g. tel:+97412345678"), text("mapLinkText", "Map link text"), link("mapLink", "Map link", LINK_HELP),
        { kind: "boolean", key: "showMap", label: "Show map", help: "With several offices, visitors switch the map with a button for each office.", default: true },
        { kind: "map", key: "mapLocation", label: "Map location", help: MAP_HELP },
      ] },
    ],
  },
};

/** Site-wide settings (header, menu, footer…). */
export const SETTINGS: Record<string, { label: string; description: string; fields: Field[]; isList?: Field }> = {
  site: {
    label: "General",
    description: "Site name, logos and the main email address.",
    fields: [
      text("name", "Site name", "Used in browser tab titles."),
      image("logoMenu", "Logo (header & footer)"), image("logo", "Logo (alternative)"), image("logoAlt", "Logo (alternative 2)"),
      image("favicon", "Browser tab icon"), text("email", "Email address", "Shown in the menu and footer."), link("emailLink", "Email link", "e.g. mailto:info@ipfq.qa"),
    ],
  },
  menu: {
    label: "Menu",
    description: "The main menu at the top of every page.",
    fields: [],
    isList: { kind: "list", key: "items", label: "Menu items", itemLabel: "Item", max: 10, fields: [text("label", "Text"), link("link", "Link", LINK_HELP), { kind: "boolean", key: "highlight", label: "Show as a button" }] },
  },
  social: {
    label: "Social media",
    description: "Social media links in the footer, menu and contact page.",
    fields: [
      text("followLabel", "Label in the footer"), text("menuFollowLabel", "Label in the phone menu"),
      { kind: "list", key: "links", label: "Links", itemLabel: "Link", max: 8, fields: [
        { kind: "select", key: "platform", label: "Platform", options: [{ value: "facebook", label: "Facebook" }, { value: "twitter", label: "X (Twitter)" }, { value: "instagram", label: "Instagram" }, { value: "youtube", label: "YouTube" }, { value: "linkedin", label: "LinkedIn" }] },
        link("url", "Address", "The full address of your page, e.g. https://www.facebook.com/…"),
      ] },
    ],
  },
  footer: {
    label: "Footer",
    description: "The dark area at the bottom of every page.",
    fields: [
      area("aboutText", "Text under the logo", undefined, 3),
      { kind: "list", key: "columns", label: "Link columns", itemLabel: "Column", max: 4, fields: [text("title", "Heading"), { kind: "list", key: "links", label: "Links", itemLabel: "Link", max: 10, fields: [text("label", "Text"), link("link", "Link", LINK_HELP)] }] },
      text("talkTitle", "Contact column heading"), area("talkText", "Contact column text", undefined, 2), text("talkLinkText", "Contact column link text"), link("talkLink", "Contact column link", LINK_HELP),
      text("phone", "Phone"), link("phoneLink", "Phone link", "e.g. tel:+97412345678"), text("email", "Email"), link("emailLink", "Email link", "e.g. mailto:info@ipfq.qa"),
      text("copyright", "Copyright line"),
    ],
  },
};

/** Image fields anywhere in content hold a media id (number). */
export const IMAGE_KINDS = new Set(["image"]);
