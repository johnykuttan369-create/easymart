(() => {
  "use strict";

  const SAVE_KEY = "miniMartTycoonSave_v1";
  const PRODUCTS = [
    {id:"apple",name:"Apples",emoji:"🍎",cost:200,price:400,level:1},
    {id:"bread",name:"Bread",emoji:"🍞",cost:300,price:500,level:1},
    {id:"milk",name:"Milk",emoji:"🥛",cost:400,price:700,level:1},
    {id:"eggs",name:"Eggs",emoji:"🥚",cost:500,price:800,level:1},
    {id:"juice",name:"Juice",emoji:"🧃",cost:300,price:600,level:1},
    {id:"chocolate",name:"Chocolate",emoji:"🍫",cost:200,price:500,level:2},
    {id:"chips",name:"Chips",emoji:"🥔",cost:200,price:400,level:2},
    {id:"cheese",name:"Cheese",emoji:"🧀",cost:500,price:900,level:3},
    {id:"cereal",name:"Cereal",emoji:"🥣",cost:600,price:1000,level:3},
    {id:"coffee",name:"Coffee",emoji:"☕",cost:700,price:1200,level:4}
  ];
  const UPGRADES = [
    {id:"shelf1",name:"Extra shelf",emoji:"🗄️",description:"+20 storage spaces for more products.",cost:150,capacity:20},
    {id:"shelf2",name:"Warehouse corner",emoji:"🏬",description:"+40 storage spaces for growing stock.",cost:350,capacity:40},
    {id:"decor",name:"Fresh new decor",emoji:"🪴",description:"A prettier store attracts more shoppers.",cost:250,customerBoost:1},
    {id:"checkout",name:"Faster checkout",emoji:"⚡",description:"Customers arrive a little more frequently.",cost:400,customerBoost:2}
  ];

  const defaultState = () => ({
    money:50000, level:1, xp:0, inventory:{}, prices:{},
    revenue:0, expenses:0, upgradeExpenses:0, customers:0, sold:0,
    upgrades:[], settings:{animations:true,sound:false}, activity:[]
  });
  let state = defaultState();
  let customerTimer = null;
  let customerCount = 0;
  const $ = (id) => document.getElementById(id);
  const money = (cents) => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format((Number(cents)||0)/100);
  const productById = (id) => PRODUCTS.find(p => p.id === id);
  const ownedUnits = () => Object.values(state.inventory).reduce((a,b)=>a+b,0);
  const capacity = () => 30 + UPGRADES.filter(u=>state.upgrades.includes(u.id)).reduce((n,u)=>n+(u.capacity||0),0);
  const freeSpace = () => Math.max(0,capacity()-ownedUnits());
  const profit = () => state.revenue-state.expenses-state.upgradeExpenses;

  function safeNumber(value,min=0,max=100000000){
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(max,Math.max(min,Math.floor(n))) : min;
  }
  function validateState(raw){
    if(!raw || typeof raw!=="object") throw new Error("Invalid save");
    const clean=defaultState();
    clean.money=safeNumber(raw.money);
    clean.level=safeNumber(raw.level,1,100);
    clean.xp=safeNumber(raw.xp,0,1000000);
    clean.revenue=safeNumber(raw.revenue);
    clean.expenses=safeNumber(raw.expenses);
    clean.upgradeExpenses=safeNumber(raw.upgradeExpenses);
    clean.customers=safeNumber(raw.customers);
    clean.sold=safeNumber(raw.sold);
    if(raw.inventory && typeof raw.inventory==="object"){
      PRODUCTS.forEach(p=>{clean.inventory[p.id]=safeNumber(raw.inventory[p.id],0,100000);});
    }
    if(raw.prices && typeof raw.prices==="object"){
      PRODUCTS.forEach(p=>{clean.prices[p.id]=safeNumber(raw.prices[p.id]??p.price,1,10000000);});
    }
    if(Array.isArray(raw.upgrades)) clean.upgrades=UPGRADES.filter(u=>raw.upgrades.includes(u.id)).map(u=>u.id);
    if(raw.settings && typeof raw.settings==="object"){
      clean.settings.animations=raw.settings.animations!==false;
      clean.settings.sound=raw.settings.sound===true;
    }
    if(Array.isArray(raw.activity)) clean.activity=raw.activity.filter(a=>a&&typeof a.text==="string").slice(0,8);
    return clean;
  }
  function saveGame(showMessage=false){
    try{
      localStorage.setItem(SAVE_KEY,JSON.stringify(state));
      if(showMessage) toast("Game saved successfully.","success");
      return true;
    }catch(error){
      console.warn("Could not save game:",error);
      if(showMessage) toast("Saving is unavailable in this browser session.","error");
      return false;
    }
  }
  function loadGame(){
    try{
      const raw=localStorage.getItem(SAVE_KEY);
      if(raw) state=validateState(JSON.parse(raw));
    }catch(error){
      console.warn("Save data could not be loaded:",error);
      state=defaultState();
      toast("A damaged save was reset. A new store is ready.","error");
    }
    PRODUCTS.forEach(p=>{if(state.prices[p.id]==null) state.prices[p.id]=p.price;});
  }
  function addActivity(icon,text){
    state.activity.unshift({icon,text,time:new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})});
    state.activity=state.activity.slice(0,8);
  }
  function toast(message,type="success"){
    const region=$("toast-region");
    if(!region) return;
    const item=document.createElement("div");
    item.className=`toast ${type}`;
    item.textContent=message;
    region.appendChild(item);
    window.setTimeout(()=>item.remove(),3200);
  }
  function playSound(){
    if(!state.settings.sound) return;
    try{
      const AudioContext=window.AudioContext||window.webkitAudioContext;
      if(!AudioContext) return;
      const ctx=new AudioContext(),osc=ctx.createOscillator(),gain=ctx.createGain();
      osc.type="sine";osc.frequency.value=660;gain.gain.setValueAtTime(.06,ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.12);
      osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.12);
      osc.onended=()=>ctx.close();
    }catch(error){console.warn("Audio is unavailable:",error);}
  }
  function transactMoney(amount,reason){
    if(!Number.isSafeInteger(amount)||amount<0) return false;
    if(state.money<amount){toast("Not enough money for this purchase.","error");return false;}
    state.money-=amount;
    if(reason==="purchase") state.expenses+=amount;
    if(reason==="upgrade") state.upgradeExpenses+=amount;
    return true;
  }
  function buyProduct(id,quantity){
    const p=productById(id),qty=safeNumber(quantity,0,10000);
    if(!p||p.level>state.level){toast("This product is still locked.","error");return;}
    if(qty<1){toast("Choose a quantity greater than zero.","error");return;}
    if(qty>freeSpace()){toast(`Not enough space. You have ${freeSpace()} spaces free.`,"error");return;}
    const total=p.cost*qty;
    if(!Number.isSafeInteger(total)||!transactMoney(total,"purchase")) return;
    state.inventory[id]=(state.inventory[id]||0)+qty;
    addActivity("📦",`Bought ${qty} ${p.name.toLowerCase()}.`);
    saveGame();renderAll();playSound();toast(`${qty} × ${p.name} added to stock.`,"success");
  }
  function setSellingPrice(id,value){
    const p=productById(id),price=Math.round(Number(value)*100);
    if(!p||!Number.isFinite(price)||price<1||price>10000000){toast("Enter a valid price greater than $0.","error");return false;}
    state.prices[id]=price;saveGame();return true;
  }
  function sellProduct(id,quantity){
    const p=productById(id),qty=safeNumber(quantity,0,10000);
    if(!p){toast("Product not found.","error");return;}
    if(qty<1){toast("Choose a quantity greater than zero.","error");return;}
    if((state.inventory[id]||0)<qty){toast("You do not have enough stock.","error");return;}
    const unitPrice=state.prices[id]??p.price,total=unitPrice*qty;
    if(!Number.isSafeInteger(total)){toast("That sale amount is too large.","error");return;}
    state.inventory[id]-=qty;state.money+=total;state.revenue+=total;state.sold+=qty;
    awardExperience(qty*10);
    addActivity("💵",`Sold ${qty} ${p.name.toLowerCase()} for ${money(total)}.`);
    saveGame();renderAll();playSound();toast(`Sale complete! +${money(total)}`,"success");
  }
  function awardExperience(points){
    state.xp+=points;
    let leveled=false;
    while(state.xp>=xpNeeded(state.level)){
      state.xp-=xpNeeded(state.level);state.level++;leveled=true;
    }
    if(leveled){addActivity("🏆",`Congratulations! Store level ${state.level} unlocked.`);toast(`Level up! Your store is now level ${state.level}.`,"success");}
  }
  function xpNeeded(level){return 100+(Math.max(1,level)-1)*50;}
  function purchaseUpgrade(id){
    const u=UPGRADES.find(x=>x.id===id);
    if(!u||state.upgrades.includes(id)){toast("This upgrade is not available.","error");return;}
    if(!transactMoney(u.cost*100,"upgrade"))return;
    state.upgrades.push(id);addActivity(u.emoji,`${u.name} purchased.`);
    saveGame();renderAll();toast(`${u.name} purchased!`,"success");playSound();
  }
  function navigate(screen){
    const valid=["dashboard","buy","sell","inventory","upgrades","statistics"];
    if(!valid.includes(screen)) screen="dashboard";
    document.querySelectorAll(".screen").forEach(el=>el.classList.toggle("active",el.id===`screen-${screen}`));
    document.querySelectorAll("[data-screen]").forEach(el=>el.classList.toggle("active",el.dataset.screen===screen));
    const titles={dashboard:"Dashboard",buy:"Buy products",sell:"Sell products",inventory:"Inventory",upgrades:"Upgrades",statistics:"Statistics"};
    $("screen-title").textContent=titles[screen];
    window.scrollTo({top:0,behavior:state.settings.animations?"smooth":"instant"});
    if(screen==="buy")renderBuy();
    if(screen==="sell")renderSell();
  }
  function el(tag,className,text){
    const node=document.createElement(tag);
    if(className)node.className=className;
    if(text!==undefined)node.textContent=text;
    return node;
  }
  function renderBuy(){
    const grid=$("buy-grid");grid.replaceChildren();
    PRODUCTS.forEach(p=>{
      const locked=p.level>state.level,card=el("article",`product-card${locked?" locked":""}`);
      const top=el("div","product-top"),emoji=el("div","product-emoji",p.emoji),details=el("div");
      details.append(el("h3","",p.name),el("small","",`Supplier price ${money(p.cost)}`));top.append(emoji,details);card.append(top);
      if(locked){card.append(el("div","locked-label",`🔒 Unlocks at level ${p.level}`));grid.append(card);return;}
      const line=el("div","price-line");line.append(el("span","","In stock"),el("b","",String(state.inventory[p.id]||0)));card.append(line);
      const row=el("div","quantity-row"),label=el("label","","Quantity"),input=el("input","quantity-input");
      input.type="number";input.min="1";input.max=String(freeSpace());input.value="1";input.inputMode="numeric";label.append(input);row.append(label);card.append(row);
      const total=el("div","price-line");total.append(el("span","","Total cost"),el("b","",money(p.cost)));card.append(total);
      input.addEventListener("input",()=>{const q=safeNumber(input.value,0,10000);total.lastChild.textContent=money(p.cost*q);});
      const btn=el("button","button primary card-action","Buy products");btn.type="button";btn.addEventListener("click",()=>buyProduct(p.id,input.value));card.append(btn);grid.append(card);
    });
    $("buy-money").textContent=money(state.money);$("buy-capacity").textContent=freeSpace();
  }
  function renderSell(){
    const grid=$("sell-grid");grid.replaceChildren();
    const available=PRODUCTS.filter(p=>(state.inventory[p.id]||0)>0&&p.level<=state.level);
    if(!available.length){grid.append(el("div","empty-state","Your shelves are empty. Visit Buy Products to purchase some stock."));}
    available.forEach(p=>{
      const card=el("article","product-card"),top=el("div","product-top"),emoji=el("div","product-emoji",p.emoji),details=el("div");
      details.append(el("h3","",p.name),el("small","",`${state.inventory[p.id]} units available`));top.append(emoji,details);card.append(top);
      const priceRow=el("div","price-line"),priceLabel=el("label","","Selling price ($)"),price=el("input","price-input");
      price.type="number";price.min=".01";price.step=".01";price.value=((state.prices[p.id]??p.price)/100).toFixed(2);priceLabel.append(price);priceRow.append(priceLabel);card.append(priceRow);
      const row=el("div","quantity-row"),label=el("label","","Quantity to sell"),qty=el("input","quantity-input");
      qty.type="number";qty.min="1";qty.max=String(state.inventory[p.id]);qty.value="1";qty.inputMode="numeric";label.append(qty);row.append(label);card.append(row);
      const total=el("div","price-line");total.append(el("span","","Estimated revenue"),el("b","",money(state.prices[p.id]??p.price)));card.append(total);
      const update=()=>{const priceCents=Math.round(Number(price.value)*100);total.lastChild.textContent=money((Number.isFinite(priceCents)?priceCents:0)*safeNumber(qty.value));};
      price.addEventListener("input",update);qty.addEventListener("input",update);
      const btn=el("button","button primary card-action","Complete sale");btn.type="button";
      btn.addEventListener("click",()=>{if(setSellingPrice(p.id,price.value))sellProduct(p.id,qty.value);});card.append(btn);grid.append(card);
    });
    $("sell-money").textContent=money(state.money);
  }
  function renderInventory(){
    const body=$("inventory-table");body.replaceChildren();
    PRODUCTS.filter(p=>(state.inventory[p.id]||0)>0).forEach(p=>{
      const tr=document.createElement("tr"),name=el("td"),wrap=el("div","table-product");
      wrap.append(el("span","table-emoji",p.emoji),el("span","",p.name));name.append(wrap);
      tr.append(name);
      [String(state.inventory[p.id]),money(p.cost),money(state.prices[p.id]??p.price),money(p.cost*(state.inventory[p.id]||0))].forEach(v=>tr.append(el("td","",v)));
      body.append(tr);
    });
    if(!body.children.length){const tr=document.createElement("tr"),td=el("td","","No products in stock yet. Visit Buy Products to get started.");td.colSpan=5;tr.append(td);body.append(tr);}
    $("inventory-count").textContent=ownedUnits();
  }
  function renderUpgrades(){
    const grid=$("upgrade-grid");grid.replaceChildren();
    UPGRADES.forEach(u=>{
      const bought=state.upgrades.includes(u.id),card=el("article","upgrade-card");
      card.append(el("div","upgrade-icon",u.emoji),el("h3","",u.name),el("p","",u.description));
      const line=el("div","price-line");line.append(el("span","","Upgrade cost"),el("b","",money(u.cost*100)));card.append(line);
      const btn=el("button",`button ${bought?"secondary":"primary"} card-action`,bought?"✓ Purchased":"Purchase upgrade");
      btn.disabled=bought;btn.type="button";btn.addEventListener("click",()=>purchaseUpgrade(u.id));card.append(btn);grid.append(card);
    });
    $("upgrade-money").textContent=money(state.money);
  }
  function renderActivity(){
    const list=$("activity-list");list.replaceChildren();
    if(!state.activity.length){list.append(el("div","empty-state","Your store activity will appear here."));return;}
    state.activity.forEach(a=>{
      const item=el("div","activity-item"),ico=el("span","activity-icon",a.icon),body=el("div");
      body.append(el("b","",a.text),el("small","",a.time||"Recently"));item.append(ico,body);list.append(item);
    });
  }
  function renderDashboard(){
    $("money").textContent=money(state.money);$("level").textContent=state.level;
    $("dash-money").textContent=money(state.money);$("dash-level").textContent=state.level;
    $("dash-revenue").textContent=money(state.revenue);$("dash-profit").textContent=money(profit());
    $("dash-customers").textContent=state.customers;
    $("xp-label").textContent=`${state.xp} / ${xpNeeded(state.level)} XP`;
    $("xp-bar").style.width=`${Math.min(100,state.xp/xpNeeded(state.level)*100)}%`;
    $("capacity-label").textContent=`${ownedUnits()} / ${capacity()}`;
    $("capacity-bar").style.width=`${Math.min(100,ownedUnits()/capacity()*100)}%`;
    $("customer-status").textContent=customerCount?`${customerCount} shopper${customerCount===1?"":"s"} visited`:"Waiting for customers";
    $("customer-area").innerHTML=customerCount?`<div class="customer-emoji">🧑‍🛒</div><p>${customerCount} shopper${customerCount===1?"":"s"} have visited your store.</p>`:`<div class="customer-emoji">🧍</div><p>Your first customers will arrive soon!</p>`;
    renderActivity();
  }
  function renderStatistics(){
    $("stat-revenue").textContent=money(state.revenue);$("stat-expenses").textContent=money(state.expenses+state.upgradeExpenses);
    $("stat-profit").textContent=money(profit());$("stat-sold").textContent=state.sold;
    $("stat-customers").textContent=state.customers;$("stat-level").textContent=state.level;
  }
  function renderAll(){
    renderDashboard();renderBuy();renderSell();renderInventory();renderUpgrades();renderStatistics();
    $("buy-money").textContent=money(state.money);$("sell-money").textContent=money(state.money);
  }
  function simulateCustomer(){
    const stocked=PRODUCTS.filter(p=>(state.inventory[p.id]||0)>0&&p.level<=state.level);
    if(!stocked.length){customerCount++;renderDashboard();return;}
    const customerTypes=[
      {name:"Budget shopper",factor:1.15},
      {name:"Regular shopper",factor:1.45},
      {name:"Premium shopper",factor:2.0}
    ];
    const type=customerTypes[Math.floor(Math.random()*customerTypes.length)];
    const p=stocked[Math.floor(Math.random()*stocked.length)];
    const price=state.prices[p.id]??p.price;
    const fairPrice=Math.round(p.cost*type.factor);
    const acceptable=price<=fairPrice;
    customerCount++;state.customers++;
    if(acceptable){
      state.inventory[p.id]--;state.money+=price;state.revenue+=price;state.sold++;
      awardExperience(10);addActivity("🧑‍🛒",`${type.name} bought ${p.name} for ${money(price)}.`);
      toast(`${type.name} bought ${p.name}! +${money(price)}`,"success");
    }else{
      addActivity("🚶",`${type.name} skipped ${p.name} because of its price.`);
    }
    saveGame();renderAll();
  }
  function startCustomerLoop(){
    if(customerTimer)window.clearInterval(customerTimer);
    const delay=Math.max(9000,18000-state.upgrades.filter(id=>id==="decor"||id==="checkout").length*2500);
    customerTimer=window.setInterval(()=>{
      if(document.hidden)return;
      if(Math.random()<.78)simulateCustomer();
    },delay);
  }
  function bindEvents(){
    document.querySelectorAll("[data-screen]").forEach(btn=>btn.addEventListener("click",()=>navigate(btn.dataset.screen)));
    document.querySelectorAll("[data-go]").forEach(btn=>btn.addEventListener("click",()=>navigate(btn.dataset.go)));
    $("settings-open").addEventListener("click",openSettings);
    $("mobile-settings").addEventListener("click",openSettings);
    $("save-button").addEventListener("click",()=>saveGame(true));
    $("settings-save").addEventListener("click",()=>{
      state.settings.animations=$("setting-animations").checked;
      state.settings.sound=$("setting-sound").checked;
      document.body.classList.toggle("no-motion",!state.settings.animations);
      saveGame();toast("Settings saved.","success");
    });
    $("reset-button").addEventListener("click",()=>{
      if(!window.confirm("Reset your supermarket? All saved progress will be permanently deleted."))return;
      state=defaultState();customerCount=0;
      try{localStorage.removeItem(SAVE_KEY);}catch(error){console.warn(error);}
      renderAll();navigate("dashboard");$("settings-dialog").close();toast("A fresh supermarket is ready!","success");
    });
    document.addEventListener("keydown",event=>{
      if(event.key==="Escape"&&$("settings-dialog").open)$("settings-dialog").close();
    });
  }
  function openSettings(){
    $("setting-animations").checked=state.settings.animations;
    $("setting-sound").checked=state.settings.sound;
    if(typeof $("settings-dialog").showModal==="function")$("settings-dialog").showModal();
    else toast("Your browser does not support the settings dialog.","error");
  }
  function init(){
    loadGame();bindEvents();renderAll();startCustomerLoop();
    document.body.classList.toggle("no-motion",!state.settings.animations);
    window.addEventListener("beforeunload",()=>saveGame());
  }
  document.addEventListener("DOMContentLoaded",init);
})();