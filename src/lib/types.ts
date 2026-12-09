/** Shapes of the site-wide settings stored in the `settings` table. */
/** `highlight` shows the menu item as a button (e.g. "Contact"). */
export type LinkItem = { label: string; link: string; highlight?: boolean };

export type SiteSettings = {
  site: {
    name: string;
    logo: number;        // header logo
    logoAlt: number;     // alternative (2x) logo
    logoMenu: number;    // logo in the mobile menu
    preloader: number;
    favicon: number;
    email: string;
    emailLink: string;
  };
  menu: LinkItem[];
  social: {
    followLabel: string;
    menuFollowLabel: string;
    links: { platform: string; url: string }[];
  };
  footer: {
    aboutText: string;
    columns: { title: string; links: LinkItem[] }[];
    talkTitle: string;
    talkText: string;
    talkLinkText: string;
    talkLink: string;
    phone: string;
    phoneLink: string;
    email: string;
    emailLink: string;
    copyright: string;
  };
};
