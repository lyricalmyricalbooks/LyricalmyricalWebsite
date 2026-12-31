import React from "react";
import { createRoot } from "react-dom/client";
import { adminApi } from "../src/app/admin/api";
import { StudioEditor } from "../src/app/admin/studio/StudioEditor";
import { RISO_NOIR_TOKENS } from "../src/app/features/site/risoNoir";
import "../src/app/admin/look/one-style.css";
import "../src/styles/index.css";
const books = [{id:"designer-book",slug:"designer-book",title:"Designer verification book",status:"published",stockLevel:10,retailPrice:20,authorName:"Example author",description:"Editable catalog description",categories:["PUBLICATIONS"],photos:[]}];
const section = (id:string,title:string) => ({id,type:"RichTextSection",visible:true,settings:{html:`<p>${title}</p>`}});
const design = { ...RISO_NOIR_TOKENS, showCookieBanner:false, showHero:true, productDetailsLayout:"tabs", categories:[{id:"publications",name:"PUBLICATIONS",showInNav:true}],
  heroPage:{sections:[section("home-section","Home template content")]},
  storefront:{sections:[section("catalog-section","Catalog template content")]},
  collectionPage:{backgroundColor:"#142b35",sections:[section("collection-section","Collection template content")]},
  productPage:{sections:[section("product-section","Product template content")]},
  wishlistPage:{sections:[section("wishlist-section","Wishlist template content")]},
  accountPage:{sections:[section("account-section","Account template content")]},
  trackingPage:{sections:[section("tracking-section","Tracking template content")]},
  page404:{sections:[section("missing-section","Missing-page template content")]},
};
localStorage.setItem("fm_wishlist_v1",JSON.stringify(["designer-book"]));
Object.assign(adminApi,{getPages:async()=>[],getCategoryBooks:async()=>books,listThemeVersions:async()=>[],saveThemeVersion:async()=>{},
 updateSettings:async(data:any,options:any)=>{(window as any).__designerSave={data,options};},discardThemeDraft:async(data:any)=>{(window as any).__designerDiscard=data;}});
createRoot(document.getElementById("root")!).render(<StudioEditor settings={{design}} onExit={()=>{}} />);
