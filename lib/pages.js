import {family} from '../public/views.js'
import {escape as e,card,path,tabs,editPanel,selection} from '../public/views.js'
export const search=(home=false)=>`<form class="search" role="search" action="/restaurants" autocomplete="off">
<label for="query" class="sr">Search restaurants, neighborhoods, cuisines, dishes and drinks</label><div class="searchbox">
<svg width="22" height="22" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
<input id="query" name="q" type="search" placeholder="Restaurants, dishes, drinks…" autocomplete="off" maxlength="120" aria-controls="suggestions" aria-expanded="false" role="combobox" aria-autocomplete="list" aria-haspopup="listbox">
<button aria-label="Search" type="submit">→</button></div><div id="suggestions" hidden role="listbox" aria-label="Search suggestions"></div></form>`
export const home=(all,edit)=>`<section class="hero"><div class="lead">
<small class="label">New York City · Dining guide</small>
<h1>New York’s best tables.<br><i>Know what to order.</i></h1>
<p>An independent guide to where to dine, how to get in and what makes each restaurant worth visiting.</p>
${search(true)}<div class="actions"><a class="cta" href="/restaurants">Explore restaurants <span>→</span></a><a href="/guides" class="text-link">Browse dining guides</a></div>
</div><aside class="contents"><small>At the table</small>
${edit.flatMap(group=>all.filter(r=>r.ordered&&family(r)===group.name).slice(0,group.name==='Indian'?2:1)).map(r=>`<a href="${path(r)}#order"><span>${e(r.name)}</span><em>${e(r.area)} ↗</em></a>`).join('')}<p>Menus and shared orders for two, four or six.</p></aside>
</section><section><div class="title"><h2>The Roy’s Reserve edit</h2><a href="/restaurants">All restaurants →</a></div><div id="edit"><p class="caption">Roy’s favorite cuisines</p>${tabs('Roy’s favorite cuisines',edit.map(g=>[g.name,editPanel(g,selection(g,all))]))}</div></section>`
export const directory=all=>`<section class="directory"><small class="label">New York City</small><h1>Restaurants</h1>${search()}
<div id="filters"></div><h2 class="sr">Restaurant results</h2><div id="results"><div class="grid">${all.slice(0,12).map(r=>card(r)).join('')}</div></div>
<noscript>${all.map(r=>`<a class="row" href="${path(r)}">${e(r.name)}</a>`).join('')}</noscript></section>`
export const about=`<article class="read"><small class="label">About the guide</small><h1>Roy’s Reserve</h1>
<p>Where to dine. How to get in. What to order.</p>
<p>Roy’s Reserve is an independent New York dining guide. A restaurant’s inclusion doesn’t imply a personal visit. Only a firsthand recommendation from Roy can appear as Roy’s Pick.</p>
<h2>How we choose</h2>
<p>We look for a reason to make the trip, whether it’s a particular kitchen, a distinctive menu or the experience of sitting at the counter. We don’t assign numerical ratings.</p>
<p>Editorial recommendations draw on menus, restaurant policies, criticism and diner accounts. We keep candidates out of the guide until they’ve been reviewed and approved. When we know how to book but haven’t settled on an order, we say so.</p>
<h2>Before you book</h2>
<p>We link directly to restaurants and reservation providers. Times refer to New York local time. A booking window doesn’t mean there’s an open table. Prices are in US dollars. Check fees, taxes, gratuity and cancellation terms before paying.</p>

<h2 id="privacy">Privacy</h2><p>This site stores saved tables and dining preferences in your browser. Orders are edited on your device. Clear site data to remove them. Cached pages can be read offline and may be out of date. The guide works without an account.</p>
<p>We keep notes and email addresses submitted here in a private inbox on Vercel so we can respond and check corrections. Please leave out sensitive information. To request deletion, <a href="/contact">send a note</a> from the same address. Vercel processes requests to host and secure this site.</p>
<p>Ask Roy opens a separate Tally inquiry form. Tally, restaurant websites and booking services apply their own privacy terms. No information is sent to the form just by reading this guide.</p>
<a href="/contact" class="text-link">A note to Roy →</a></article>`
export const contact=`<section><h1>A note to Roy.</h1><p>Ask about dinner, suggest a restaurant or send a correction. Please leave out sensitive information. We keep your email and message in a private inbox to handle your request. <a href="/about#privacy">Privacy</a></p><noscript><p>Please use <a href="https://tally.so/r/VpzdLJ">Ask Roy</a> to send a note without JavaScript.</p></noscript><form method="post" action="/api/notes"><input type="hidden" name="website" value=""><label>Subject<select name="topic"><option>Dining question</option><option>Restaurant recommendation</option><option>Correction</option></select></label><label>Your email<input type="email" name="email" autocomplete="email" maxlength="254" required></label><label>Your note<textarea name="message" rows="5" required maxlength="2500"></textarea></label><button disabled class="cta">Send note →</button><p role="status"></p></form></section>`


export const methodology=`<article class="read"><a class="back" href="/about">← About the guide</a>
<h1>Research &amp; sources</h1><p>Restaurant listings and complete ordering guides have different standards. Menu highlights are a short selection. The ideal order appears only where we’ve reviewed a combination for that party.</p>
<h2>Choosing dishes</h2><p>Official menus establish names, sizes and ingredients. We weigh independent coverage from publications such as The Infatuation, Eater and the Michelin Guide alongside the restaurant’s own descriptions. Menu highlights include verified options. The essentials are a shorter edit informed by independent coverage. Portions in suggested orders reflect how we would divide a meal. A blank category makes no claim about the rest of the menu. Vegetarian meals exclude drinks and sweets whose preparation we couldn’t establish. Roy’s Pick is reserved for Roy’s own signed-off choices.</p>
<p>Examples include <a href="https://www.rubirosanyc.com/menus/">Rubirosa’s menu</a>, its <a href="https://www.rubirosanyc.com/catering/">pizza portions</a> and <a href="https://www.theinfatuation.com/new-york/reviews/rubirosa">independent review</a>. We use different sources for different restaurants.</p>
<h2>What the check includes</h2>
<p>US dollars, using the listed serving or menu price. We omit estimates when we can’t price the full selection. Estimated totals use <a href="https://www.nyc.gov/site/finance/business/business-nys-sales-tax.page">New York City’s 8.875% tax</a> and an optional 20% pretax gratuity. We omit the suggested tip when gratuity is included. A separate service fee can still apply. Credited deposits count toward the bill. <a href="https://www.tax.ny.gov/pubs_and_bulls/tg_bulletins/st/gratuities.htm">Service charges and gratuities</a> may be taxed differently. Additional fees can change the final bill.</p>
<h2>Finding a table</h2><p>Release times are in New York local time. We look first to restaurant policies and booking platforms, then compare listings with <a href="https://www.nycrsvps.com/">NYC RSVPs</a> when available. We don’t track live inventory. An old release time drops out of the guide until it’s checked again.</p>
<p>The refresh month marks the latest editorial work. Individual menus, prices and policies have separate review dates. <a href="/contact?topic=Correction">Send a correction</a> if anything has changed.</p></article>`
