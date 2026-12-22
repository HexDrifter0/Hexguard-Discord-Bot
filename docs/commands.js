(()=>{"use strict";
const list=document.getElementById("command-list"),search=document.getElementById("command-search"),filter=document.getElementById("command-category"),count=document.getElementById("command-count");
if(!list||!search||!filter||!count)return;
const nf=n=>new Intl.NumberFormat(language==="es"?"es-ES":"en-US").format(n);
let chips=document.getElementById("command-chips");if(!chips){chips=document.createElement("div");chips.id="command-chips";chips.className="filter-chips";chips.setAttribute("aria-label","Active filters");count.after(chips)}
let commands=[],language=document.documentElement.lang==="es"?"es":"en";
const text=(en,es)=>language==="es"?es:en;
const PERM_BITS=[[1n<<1n,"Kick Members","Expulsar miembros"],[1n<<2n,"Ban Members","Banear miembros"],[1n<<3n,"Administrator","Administrador"],[1n<<4n,"Manage Channels","Gestionar canales"],[1n<<5n,"Manage Server","Gestionar servidor"],[1n<<7n,"View Audit Log","Ver registro de auditoría"],[1n<<10n,"View Channels","Ver canales"],[1n<<11n,"Send Messages","Enviar mensajes"],[1n<<13n,"Manage Messages","Gestionar mensajes"],[1n<<14n,"Embed Links","Insertar enlaces"],[1n<<15n,"Attach Files","Adjuntar archivos"],[1n<<16n,"Read Message History","Leer historial de mensajes"],[1n<<28n,"Manage Roles","Gestionar roles"],[1n<<29n,"Manage Webhooks","Gestionar webhooks"],[1n<<34n,"Manage Threads","Gestionar hilos"],[1n<<35n,"Create Public Threads","Crear hilos públicos"],[1n<<36n,"Create Private Threads","Crear hilos privados"],[1n<<38n,"Send Messages in Threads","Enviar mensajes en hilos"],[1n<<40n,"Moderate Members","Moderar miembros"]];
const formatPermission=(raw,lang)=>{
 const match=typeof raw==="string"&&raw.match(/^(?:Discord permission|Permiso de Discord):?\s*(\d+)$/i);
 if(!match)return raw;
 try{
  const bits=BigInt(match[1]);
  const names=PERM_BITS.filter(([flag])=>(bits&flag)===flag).map(([,en,es])=>lang==="es"?es:en);
  if(names.length)return names.join(", ");
 }catch{}
 return raw;
};
const element=(tag,className,value)=>{const node=document.createElement(tag);if(className)node.className=className;if(value!==undefined)node.textContent=value;return node};
const appendOption=(parent,option,commandName,subName)=>{
 const line=element("li","command-option");const code=element("code","",subName?"/"+commandName+" "+subName+" <"+text(option.name,option.nameEs||option.name)+">":"/"+commandName+" <"+text(option.name,option.nameEs||option.name)+">");line.append(code,element("span","",option.description[language]));if(option.required)line.append(element("small","option-required",text("required","obligatorio")));parent.append(line);
};
const render=()=>{
 const query=search.value.trim().toLocaleLowerCase(language),category=filter.value;
 const matched=commands.filter(command=>{
  const permEn=formatPermission(command.permission,"en"),permEs=formatPermission(command.permissionEs,"es");
  const corpus=[command.name,command.nameEs,command.description.en,command.description.es,permEn,permEs,...command.subcommands.flatMap(sub=>[sub.name,sub.nameEs,sub.description.en,sub.description.es,...sub.options.flatMap(option=>[option.name,option.nameEs,option.description.en,option.description.es])]),...command.options.flatMap(option=>[option.name,option.nameEs,option.description.en,option.description.es])].join(" ").toLocaleLowerCase(language);
  return(category==="all"||command.category===category)&&(!query||corpus.includes(query));
 });
 list.replaceChildren();
 count.textContent=language==="es"?nf(matched.length)+" de "+nf(commands.length)+" comandos":"Showing "+nf(matched.length)+" of "+nf(commands.length)+" commands";
 chips.replaceChildren();chips.setAttribute("aria-label",text("Active filters","Filtros activos"));
 const addChip=(label,clear)=>{const b=element("button","filter-chip");b.type="button";b.append(element("span","",label),element("span","filter-chip-x","×"));b.setAttribute("aria-label",text("Remove filter: ","Quitar filtro: ")+label);b.addEventListener("click",()=>{clear();render();search.focus()});chips.append(b)};
 if(query)addChip("“"+search.value.trim()+"”",()=>{search.value=""});
 if(category!=="all")addChip(filter.options[filter.selectedIndex].textContent,()=>{filter.value="all"});
 chips.hidden=!chips.children.length;
 if(!matched.length){list.append(element("p","command-empty",text("No commands match these filters.","Ningún comando coincide con estos filtros.")));return}
 for(const command of matched){
  const commandName=text(command.name,command.nameEs||command.name);const card=element("article","command-card"),head=element("div","command-card-head"),title=element("h2","", "/"+commandName),categoryTag=element("span","command-category",command.categoryLabel[language]);
  head.append(title,categoryTag);card.append(head,element("p","command-description",command.description[language]));
  const permission=element("div","command-permission");permission.append(element("strong","",text("Required permission: ","Permiso necesario: ")),document.createTextNode(formatPermission(language==="es"?command.permissionEs:command.permission,language)));card.append(permission);
  if(command.permissionNote)card.append(element("p","command-permission-note",command.permissionNote[language]));
  if(command.subcommands.length){
   const subTitle=element("h3","",text("Subcommands","Subcomandos"));card.append(subTitle);const subList=element("ul","command-subcommands");
   for(const sub of command.subcommands){const item=element("li","command-subcommand"),row=element("div","command-subcommand-head");row.append(element("code","", "/"+commandName+" "+text(sub.name,sub.nameEs||sub.name)),element("span","",sub.description[language]));item.append(row);
    if(sub.options.length){const options=element("ul","command-options");sub.options.forEach(option=>appendOption(options,option,commandName,text(sub.name,sub.nameEs||sub.name)));item.append(options)}subList.append(item)}
   card.append(subList);
  }
  if(command.options.length){card.append(element("h3","",text("Options","Opciones")));const options=element("ul","command-options");command.options.forEach(option=>appendOption(options,option,commandName));card.append(options)}
  list.append(card);
 }
};
const setLanguage=lang=>{
 language=lang==="es"?"es":"en";
 search.placeholder=text("Search by command, purpose or option","Buscar por comando, función u opción");
 filter.options[0].textContent=text("All categories","Todas las categorías");
 for(const option of [...filter.options].slice(1)){const category=commands.find(command=>command.category===option.value)?.categoryLabel; if(category)option.textContent=category[language]}
 render();
};
search.addEventListener("input",render);filter.addEventListener("change",render);
document.addEventListener("hexguard:language",event=>setLanguage(event.detail?.language));
fetch("commands.json").then(response=>{if(!response.ok)throw new Error("HTTP "+response.status);return response.json()}).then(data=>{commands=data;setLanguage(language)}).catch(()=>{list.replaceChildren(element("p","command-empty",text("The command registry could not be loaded. Please try again later.","No se pudo cargar el registro de comandos. Inténtalo de nuevo más tarde.")));});
setLanguage(language);
})();