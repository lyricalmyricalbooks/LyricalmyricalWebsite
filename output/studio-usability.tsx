import React from "react";
import { createRoot } from "react-dom/client";
import { adminApi } from "../src/app/admin/api";
import { StudioEditor } from "../src/app/admin/studio/StudioEditor";
import "../src/app/admin/look/one-style.css";
import "../src/styles/index.css";
const design = { showCookieBanner:false, showAnnouncement: true, announcementText: "New books are here", announcementScrolling: true, categories: [{ id: "publications", name: "PUBLICATIONS", showInNav: true }], heroPage: { sections: [
  { id: "poetry", type: "FAQSection", visible: true, settings: { title: "Poetry questions", items: [{ id: "question", question: "Where do you ship?", answer: "Across Canada." }] } },
  {id:"gridheader",type:"ProductGridHeaderSection",visible:true,settings:{title:"Catalog",navText:"Books · About",navGap:40}},
  { id: "composition", type: "CompositionSection", visible: true, settings: {title:"Our shelves",gridColumns:12,gridGap:24,items:[{id:"text1",type:"text",title:"New titles"},{id:"text2",type:"text",title:"Backlist"}]} },
  { id: "pagecontent", type: "PageContentSection", visible: true, settings: {titleOverride:"Our publisher",topSpacing:64,paddingTop:32} },
  { id: "news", type: "RichTextSection", visible: true, settings: { html: "<p><strong>Publisher news</strong></p>" } },
] } };
Object.assign(adminApi, { getPages: async () => [], getCategoryBooks: async () => [], listThemeVersions: async () => [], saveThemeVersion: async () => {},
 updateSettings: async (data: any, options: any) => { (window as any).__studioSave = { data, options }; },
 discardThemeDraft: async (data: any) => { (window as any).__studioDiscard = data; }
});
createRoot(document.getElementById("root")!).render(<StudioEditor settings={{design, info: {description: "Original publisher description"}}} onExit={() => {}} />);
