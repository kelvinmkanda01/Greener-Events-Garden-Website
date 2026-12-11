const API = "";
const emptyContent = {
 siteName:"Greener Events Garden",tagline:"",navigation:[],
 hero:{eyebrow:"Celebrate beautifully",heading:"GREENER EVENTS GARDEN",description:"A place for gathering & unforgettable moments",primaryActionLabel:"MAKE AN ENQUIRY",primaryActionHref:"/contact",backgroundImageUrl:""},
 about:{eyebrow:"Discover",heading:"OUR STORY",body:"Greener Events Garden is a welcoming setting for celebrations, meaningful gatherings and beautifully memorable occasions. Thoughtfully designed spaces, warm hospitality and attention to detail come together to make every event feel special.\n\nFrom intimate celebrations to grand occasions, our garden offers a distinctive atmosphere where people connect, celebrate and create lasting memories.",imageUrl:"",imageAltText:""},
 events:{heading:"Events",description:"",items:[]},services:{heading:"Services",description:"",items:[]},gallery:{heading:"GALLERY",description:"",items:[]},venue:{heading:"",description:"",address:"",hours:"",mapUrl:""},contact:{phone:"",email:"",whatsapp:"",address:""},socialLinks:[],footer:{description:"",copyright:""},legal:{terms:"",privacy:"",cookies:""}
};
const esc = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl = value => {try{const u=new URL(value,location.origin);return ["https:","http:","mailto:","tel:"].includes(u.protocol)?u.href:"#"}catch{return "#"}};
function imageBlock(url,alt,label,extra=""){return url?'<img src="'+esc(url)+'" alt="'+esc(alt||label)+'" loading="lazy">':'<span>'+esc(label)+'</span><small>CLIENT PHOTOGRAPH TO BE ADDED</small>'}
function render(c){
 const routeByLabel={"HOME":"/","OUR STORY":"/our-story","EVENTS":"/events","GALLERY":"/gallery","LOCATION":"/location","CONTACT":"/contact"};
 const navItems=(c.navigation?.length?c.navigation:[{label:"HOME"},{label:"OUR STORY"},{label:"EVENTS"},{label:"GALLERY"},{label:"LOCATION"},{label:"CONTACT"}]).map(n=>({...n,href:routeByLabel[String(n.label||"").toUpperCase()]||n.href||"/"}));
 document.title=c.siteName||"Greener Events Garden";
 const mapLink=c.venue.mapUrl|| (c.venue.address?"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(c.venue.address):"");
 let mapEmbedUrl="";
 try{const mapCandidate=new URL(c.venue.mapUrl||"");if(["www.google.com","google.com","maps.google.com"].includes(mapCandidate.hostname)&&mapCandidate.pathname.startsWith("/maps/embed"))mapEmbedUrl=mapCandidate.href}catch{}
 document.getElementById("app").innerHTML=`
 <header class="site-header"><a class="wordmark" href="/" aria-label="Greener Events Garden home">Greener</a><button class="menu-toggle" aria-label="Open navigation" aria-expanded="false">☰</button><nav class="main-nav" aria-label="Main navigation">${navItems.map(n=>'<a href="'+esc(n.href)+'"'+(n.href===(location.pathname.replace(/\\/+$/,"")||"/")?' aria-current="page"':"")+'>'+esc(n.label)+'</a>').join("")}</nav><div class="social-nav">${(c.socialLinks||[]).slice(0,4).map(s=>'<a href="'+esc(safeUrl(s.url))+'" target="_blank" rel="noopener noreferrer" aria-label="'+esc(s.label||s.platform)+'">'+esc((s.platform||"").slice(0,2).toUpperCase())+'</a>').join("")}</div></header>
 <main id="home"><section class="hero" data-page="home"><div class="hero-main ${c.hero.backgroundImageUrl?'has-image':''}" ${c.hero.backgroundImageUrl?'style="--hero-image:url(\''+esc(c.hero.backgroundImageUrl)+'\')"':''}><p class="script-heading">${esc(c.hero.eyebrow||"Celebrate beautifully")}</p><h1>${esc(c.hero.heading||c.siteName)}</h1><div class="gold-rule"></div><p class="hero-subtitle">${esc(c.hero.description||c.tagline)}</p><a class="primary-cta" href="${esc(c.hero.primaryActionHref||"#contact")}">${esc(c.hero.primaryActionLabel||"MAKE AN ENQUIRY")}</a>${!c.hero.backgroundImageUrl?'<span class="asset-note">VENUE / EVENT PHOTOGRAPH TO BE ADDED</span>':''}</div><div class="scroll-cue" aria-hidden="true">⌄</div></section>
 <section class="story" id="story" data-page="our-story"><div class="story-copy"><p class="script-heading small">${esc(c.about.eyebrow||"Discover")}</p><h2 class="section-title">${esc(c.about.heading||"OUR STORY")}</h2><span class="ornament">✳</span>${(c.about.body||"").split(/\n+/).filter(Boolean).map(p=>'<p>'+esc(p)+'</p>').join("")}</div><div class="story-images"><div class="photo-placeholder">${imageBlock(c.about.imageUrl,c.about.imageAltText,"VENUE PHOTOGRAPH")}</div><div class="photo-placeholder">${imageBlock(c.gallery.items?.[0]?.imageUrl,c.gallery.items?.[0]?.altText,"EVENT / CELEBRATION DETAIL")}</div></div></section>
 <section class="happenings" id="happenings" data-page="gallery"><h2 class="section-title">GALLERY</h2><div class="gallery-strip">${(c.gallery.items||[]).slice(0,5).map((g,i)=>'<div class="gallery-tile">'+(g.imageUrl?'<img src="'+esc(g.imageUrl)+'" alt="'+esc(g.altText||g.caption||"Gallery image")+'" loading="lazy">':'<span>GALLERY IMAGE '+String(i+1).padStart(2,"0")+'</span>')+'</div>').join("")||Array.from({length:5},(_,i)=>'<div class="gallery-tile"><span>GALLERY IMAGE '+String(i+1).padStart(2,"0")+'</span></div>').join("")}</div></section>
 ${c.services.items?.length?'<section class="optional-section" id="services" data-page="events"><h2>Our offerings</h2><p>'+esc(c.services.description)+'</p><div class="content-cards">'+c.services.items.map(x=>'<article class="content-card">'+(x.imageUrl?'<img src="'+esc(x.imageUrl)+'" alt="'+esc(x.altText)+'" loading="lazy">':'')+'<h3>'+esc(x.title)+'</h3><p>'+esc(x.description)+'</p></article>').join("")+'</div></section>':''}
 ${c.events.items?.length?'<section class="optional-section" id="events" data-page="events"><h2>'+esc(c.events.heading||"Events")+'</h2><p>'+esc(c.events.description)+'</p><div class="content-cards">'+c.events.items.map(x=>'<article class="content-card">'+(x.imageUrl?'<img src="'+esc(x.imageUrl)+'" alt="'+esc(x.altText)+'" loading="lazy">':'')+'<h3>'+esc(x.title)+'</h3><p>'+esc(x.description)+'</p></article>').join("")+'</div></section>':''}
 <section class="location-section" id="location" data-page="location"><div class="location-copy"><p class="script-heading small">Find us</p><h2>Visit Greener Events Garden</h2><p>${esc(c.venue.description||"We look forward to welcoming you. Use the map to plan your visit.")}</p>${c.venue.address?'<p class="location-address">'+esc(c.venue.address)+'</p>':''}${c.venue.hours?'<p class="location-hours">'+esc(c.venue.hours)+'</p>':''}</div><div class="map-panel">${mapEmbedUrl?'<iframe src="'+esc(mapEmbedUrl)+'" title="Google Maps location for Greener Events Garden" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>':'<div class="map-placeholder"><strong>GOOGLE MAPS LOCATION</strong><p>The exact venue map will appear here after the owner shares the correct Google Maps pin.</p></div>'}${mapLink?'<a class="map-directions" href="'+esc(safeUrl(mapLink))+'" target="_blank" rel="noopener noreferrer">OPEN IN GOOGLE MAPS ↗</a>':''}</div></section>
 <section class="contact-section" id="contact" data-page="contact"><div class="contact-copy"><p class="script-heading small">Get in touch</p><h2>Let's celebrate</h2><p>Tell us about the occasion you're planning. Our team would love to hear from you.</p><div class="contact-details">${c.contact.phone?'<div>PHONE · <a href="tel:'+esc(c.contact.phone)+'">'+esc(c.contact.phone)+'</a></div>':''}${c.contact.email?'<div>EMAIL · <a href="mailto:'+esc(c.contact.email)+'">'+esc(c.contact.email)+'</a></div>':''}${c.contact.whatsapp?'<div>WHATSAPP · <a href="'+esc(safeUrl('https://wa.me/'+c.contact.whatsapp.replace(/\D/g,'')))+'">Message us</a></div>':''}${c.contact.address?'<div>LOCATION · '+esc(c.contact.address)+'</div>':''}</div></div><form class="enquiry-form" id="enquiry"><label>Your name<input name="name" autocomplete="name" required></label><label>Email address<input name="email" type="email" autocomplete="email" required></label><label>Phone number<input name="phone" type="tel" autocomplete="tel"></label><label>Event type<select name="eventType"><option value="">Select an event type</option><option>Wedding</option><option>Birthday</option><option>Corporate event</option><option>Private celebration</option><option>Other</option></select></label><label>Preferred date<input name="eventDate" type="date"></label><label>Estimated number of guests<input name="guestCount" type="number" min="1" max="10000" inputmode="numeric"></label><label>Message<textarea name="message" minlength="10" maxlength="3000" required></textarea></label><div class="form-trap" aria-hidden="true"><label>Leave this field empty<input name="website" tabindex="-1" autocomplete="off"></label></div><div class="enquiry-actions"><button type="submit">SEND VIA WHATSAPP</button><button type="button" class="email-option" id="send-email">SEND VIA EMAIL</button></div><p class="form-status" role="status" aria-live="polite">Choose WhatsApp or email. Your message will be prepared for you to review and send.</p></form></section>
 </main><footer class="site-footer"><h2>FOLLOW ALONG</h2><div class="footer-social">${(c.socialLinks||[]).map(s=>'<a href="'+esc(safeUrl(s.url))+'" target="_blank" rel="noopener noreferrer">'+esc(s.label||s.platform)+'</a>').join("")}</div><div class="footer-bottom"><div>${esc(c.footer.description||"Greener Events Garden")}</div><div>${esc(c.footer.copyright||"© Greener Events Garden. All rights reserved.")}</div><div class="footer-links"><a href="/terms">TERMS & CONDITIONS</a><a href="/privacy">PRIVACY POLICY</a><a href="/cookies">COOKIES POLICY</a></div></div></footer>
 <section class="legal-page" id="legal-page" hidden><aside class="legal-nav"><a href="/terms">Terms & Conditions</a><a href="/privacy">Privacy Policy</a><a href="/cookies">Cookies Policy</a></aside><article class="legal-copy"><h1 id="legal-title"></h1><div id="legal-body"></div></article></section>
 <aside class="cookie-banner" id="cookie-banner" aria-label="Cookie preferences"><strong>Cookie preferences</strong><p>We use essential storage to remember your cookie choice. Optional analytics or marketing cookies will not be enabled unless you choose to allow them.</p><div class="cookie-actions"><button data-consent="accept">Accept all</button><button data-consent="reject">Reject optional</button><button data-consent="manage">Manage</button></div><div id="cookie-manage" hidden><p>Only essential site functionality is active. No analytics or advertising cookies are configured.</p><button data-consent="reject">Save essential only</button></div></aside>`;
 const menu=document.querySelector(".menu-toggle"),nav=document.querySelector(".main-nav");menu?.addEventListener("click",()=>{const open=nav.classList.toggle("open");menu.setAttribute("aria-expanded",String(open));menu.textContent=open?"×":"☰"});nav?.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>{nav.classList.remove("open");menu?.setAttribute("aria-expanded","false")}));
 const route=location.pathname.replace(/\/+$/,"")||"/";
 const routePages={"/":"home","/our-story":"our-story","/events":"events","/gallery":"gallery","/location":"location","/contact":"contact"};
 const legalPages={"/terms":"terms","/privacy":"privacy","/cookies":"cookies"};
 const legalKey=legalPages[route], page=routePages[route]||"home";
 const main=document.querySelector("main"),footer=document.querySelector(".site-footer"),legal=document.getElementById("legal-page");
 if(legalKey){
  document.body.classList.add("legal-document");
  main.hidden=true;
  footer.hidden=false;
  legal.hidden=false;
  legal.classList.add("legal-in-footer");
  footer.append(legal);
  document.getElementById("legal-title").textContent=({terms:"Terms & Conditions",privacy:"Privacy Policy",cookies:"Cookies Policy"})[legalKey];
  const body=document.getElementById("legal-body");body.replaceChildren();
  (c.legal?.[legalKey]||"This policy is being prepared by the website owner.").split(/\n+/).filter(Boolean).forEach(line=>{const p=document.createElement("p");p.textContent=line;body.append(p)});
 }else{
  main.querySelectorAll(":scope > section").forEach(section=>{section.hidden=section.dataset.page!==page});
  if(page==="events"&&!main.querySelector('[data-page="events"]')){const section=document.createElement("section");section.className="optional-section";section.dataset.page="events";section.innerHTML='<h2>Events</h2><p>Event information will be added soon. Please contact us to discuss your plans.</p>';main.append(section)}
 }
  const enquiryForm=document.getElementById("enquiry");
 const buildEnquiryMessage=()=>{
  const data=new FormData(enquiryForm);
  const name=String(data.get("name")||"").trim();
  const email=String(data.get("email")||"").trim();
  const phone=String(data.get("phone")||"").trim();
  const eventType=String(data.get("eventType")||"").trim();
  const eventDate=String(data.get("eventDate")||"").trim();
  const guestCount=String(data.get("guestCount")||"").trim();
  const message=String(data.get("message")||"").trim();
  return [
   "Hello Greener Events Garden,",
   "",
   "I would like to make an event enquiry.",
   "",
   "Name: "+name,
   "Email: "+email,
   phone?"Phone: "+phone:"",
   eventType?"Event type: "+eventType:"",
   eventDate?"Preferred date: "+eventDate:"",
   guestCount?"Estimated guests: "+guestCount:"",
   "",
   "Message:",
   message,
   "",
   "I look forward to hearing from you."
  ].filter((line,index)=>line!==""||[1,3,10].includes(index)).join("\n");
 };
 const recordEnquiry=async channel=>{
  const data=new FormData(enquiryForm);
  const payload=Object.fromEntries(data.entries());
  payload.channel=channel;
  const response=await fetch(API+"/api/public/enquiries",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify(payload)});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.error||"We couldn't record your enquiry. Please try again.");
  return result;
 };
 enquiryForm?.addEventListener("submit",async e=>{
  e.preventDefault();
  if(!enquiryForm.reportValidity())return;
  const status=enquiryForm.querySelector(".form-status");
  const phoneDigits=String(c.contact?.whatsapp||"").replace(/\D/g,"");
  if(phoneDigits.length<8||phoneDigits.length>15){
   status.textContent="The venue's WhatsApp number has not been added yet. Please use the email option or the contact details on this page.";
   status.classList.remove("success");
   return;
  }
  const popup=window.open("about:blank","_blank");
  try{
   await recordEnquiry("whatsapp");
   const whatsappUrl="https://wa.me/"+phoneDigits+"?text="+encodeURIComponent(buildEnquiryMessage());
   if(popup)popup.location.href=whatsappUrl;else window.location.href=whatsappUrl;
   status.textContent="Your enquiry has been recorded. WhatsApp is opening with your message ready. Review it and press Send.";
   status.classList.add("success");
  }catch(error){popup?.close();status.textContent=error.message;status.classList.remove("success")}
 });
 document.getElementById("send-email")?.addEventListener("click",async()=>{
  if(!enquiryForm.reportValidity())return;
  const status=enquiryForm.querySelector(".form-status");
  const recipient=String(c.contact?.email||"").trim();
  if(!recipient){
   status.textContent="The venue's email address has not been added yet. Please use WhatsApp or the contact details on this page.";
   status.classList.remove("success");
   return;
  }
  const subject=encodeURIComponent("Event enquiry — Greener Events Garden");
  const body=encodeURIComponent(buildEnquiryMessage());
  try{
   await recordEnquiry("email");
   window.location.href="mailto:"+encodeURIComponent(recipient)+"?subject="+subject+"&body="+body;
   status.textContent="Your enquiry has been recorded. Your email application will open with the message ready. Review it and press Send.";
   status.classList.add("success");
  }catch(error){status.textContent=error.message;status.classList.remove("success")}
 });
 const banner=document.getElementById("cookie-banner");if(!localStorage.getItem("geg-cookie-choice"))banner.style.display="block";banner?.querySelectorAll("[data-consent]").forEach(b=>b.addEventListener("click",()=>{if(b.dataset.consent==="manage"){document.getElementById("cookie-manage").hidden=false;return}localStorage.setItem("geg-cookie-choice",b.dataset.consent);banner.style.display="none"}));
}
fetch(API+"/api/public/content",{headers:{Accept:"application/json"}}).then(r=>{if(!r.ok)throw new Error("Unable to load published website content");return r.json()}).then(data=>render(data.content||emptyContent)).catch(()=>render(emptyContent));
