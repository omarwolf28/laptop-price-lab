import {predict,example} from "./inference.js";

const euro = new Intl.NumberFormat("en-IE",{style:"currency",currency:"EUR"});
const get = (id)=>document.getElementById(id);
const form=get("specs");
let model;
let exampleLoaded=false;
const fields=[
 ["Company","Brand"],["TypeName","Laptop type"],["os_family","Operating system"],
 ["cpu_family","CPU family"],["cpu_ghz","CPU clock (GHz)",0.5,8,0.01,2.5],["ram_gb","RAM (GB)",1,256,1,8],
 ["gpu_vendor","GPU vendor"],["gpu_tier","GPU tier"],["weight_kg","Weight (kg, optional)",0.2,12,0.01,1.85],
 ["Inches","Screen diagonal (in)",5,30,0.1,15.6],["width","Screen width (px)",320,10000,1,1920],["height","Screen height (px)",240,10000,1,1080],
 ["SSD_gb","SSD storage (GB)",0,20000,1,256],["HDD_gb","HDD storage (GB)",0,20000,1,0],
 ["Hybrid_gb","Hybrid storage (GB)",0,20000,1,0],["Flash Storage_gb","Flash storage (GB)",0,20000,1,0],
];
const defaults={Company:"Lenovo",TypeName:"Notebook",os_family:"Windows",cpu_family:"Intel Core i5",gpu_vendor:"Intel",gpu_tier:"HD"};

function renderFields() {
  for (const [key,label,min,max,step,value] of fields) {
    const wrapper=document.createElement("label");
    wrapper.textContent=label;
    const numeric=min!==undefined;
    const input=document.createElement(numeric?"input":"select");
    input.name=key;
    if(numeric) {
      Object.assign(input,{type:"number",min,max,step,value,required:key!=="weight_kg"});
    } else {
      const category=model.categorical.find((item)=>item.name===key);
      const known = Object.keys(category.values).filter((item)=>item!=="__unknown__");
      if(key==="cpu_family") known.push("AMD Ryzen 5");
      for(const item of [...new Set(known)].sort()) {
        input.add(new Option(item,item));
      }
      input.add(new Option("Other / new category","__unknown__"));
      input.value=defaults[key];
    }
    wrapper.append(input);
    get("fields").append(wrapper);
  }
}

function estimate() {
  const specs=Object.fromEntries(new FormData(form));
  specs.IPS=form.elements.IPS.checked;
  specs.Touchscreen=form.elements.Touchscreen.checked;
  const price=predict(model,specs);
  get("price").textContent=price>=0?euro.format(price):"Estimate unavailable";
  get("result-note").textContent=price<0?"This configuration produced a negative model output. Try a configuration closer to those in the dataset.":specs.weight_kg===""?"Weight was filled using the training median. The estimate uses historical listings.":"Estimate based on historical listings. Current retail prices can differ.";
  get("example-note").hidden=!exampleLoaded;
}

function bars(title,summary,rows,format=(n)=>n.toLocaleString("en")) {
  const panel=document.createElement("article");
  panel.className="panel chart";
  const heading=document.createElement("h3");
  heading.textContent=title;
  const detail=document.createElement("small");
  detail.textContent=summary;
  const list=document.createElement("div");
  list.className="bars";
  const max=Math.max(...rows.map(([,v])=>v));
  for(const [name,count] of rows) {
    const row=document.createElement("div");
    row.className="bar-row";
    const label=document.createElement("span");
    label.textContent=name;
    const track=document.createElement("div");
    track.className="track";
    track.setAttribute("aria-hidden","true");
    const bar=document.createElement("span");
    bar.style.width=(100*count/max)+"%";
    track.append(bar);
    const value=document.createElement("strong");
    value.textContent=format(count);
    row.append(label,track,value);
    list.append(row);
  }
  panel.append(heading,detail,list);
  get("charts").append(panel);
}

function renderResults() {
  const results=[
    ["A · Wider network",euro.format(model.validationMAE),euro.format(model.testMAE),model.testR2.toFixed(3)],
    ["Large · Regularized + early stopping","€182.62","€198.71","0.840"],
    ["Large · Prolonged training (diagnostic)","€183.96","€184.60","0.877"],
    ["Reference / C · Prices in thousands","€199.59","€211.28","0.840"],
    ["C · Raw euros","€203.10","€208.73","0.800"],
    ["B · SGD optimizer","€219.88","€244.21","0.771"],
    ["Linear Regression (baseline)","€238.63","€240.90","0.768"],
  ];
  results.forEach((result,i)=>{
    const row=get("scores").insertRow();
    if(i===0) row.className="selected";
    for(const value of result) row.insertCell().textContent=value;
  });
  get("hero-mae").textContent=euro.format(model.testMAE);
}

function renderCurve() {
  const {mae,val_mae}=model.curves;
  const ymax=Math.ceil(Math.max(...mae,...val_mae)/100)*100;
  const x=(i)=>60+i*438/(mae.length-1);
  const y=(v)=>178-v*148/ymax;
  const path=(data)=>data.map((v,i)=>(i?"L":"M")+x(i)+" "+y(v)).join(" ");
  const grid=[0,.25,.5,.75,1].map((ratio)=>{
    const value=ymax*ratio;
    return '<line x1="60" x2="498" y1="'+y(value)+'" y2="'+y(value)+'" stroke="#454439"/><text x="51" y="'+(y(value)+4)+'" text-anchor="end">€'+Math.round(value)+'</text>';
  }).join("");
  get("training").innerHTML='<h3>Selected model training curves</h3><small>MAE in euros by epoch · best validation checkpoint at epoch '+model.epoch+'</small><svg class="curve" viewBox="0 0 520 218" role="img" aria-label="Training and validation MAE over 100 epochs; checkpoint at epoch '+model.epoch+'"><g fill="#bcb9aa" font-size="13">'+grid+'<text x="60" y="204">1</text><text x="270" y="204">Epoch</text><text x="498" y="204" text-anchor="end">100</text></g><path d="'+path(mae)+'" stroke="#f5d451" stroke-width="2.5" fill="none"/><path d="'+path(val_mae)+'" stroke="#d4d2c4" stroke-width="2" fill="none"/><line x1="'+x(model.epoch-1)+'" x2="'+x(model.epoch-1)+'" y1="30" y2="178" stroke="#bcb9aa" stroke-dasharray="5 5"/></svg><div class="legend"><span>● Training</span><span>● Validation</span></div>';
}

try {
  const response=await fetch("./model.json");
  if(!response.ok) throw new Error("Model asset unavailable");
  model=await response.json();
  renderFields();
  renderResults();
  bars("Price distribution","Raw listings grouped into €500 bands.",model.eda.prices);
  bars("Laptop types","Number of raw listings for each category.",model.eda.types);
  bars("RAM distribution","Number of raw listings by RAM capacity.",model.eda.ram);
  bars("Median price by laptop type","Median raw asking price within each category.",model.eda.medianByType,euro.format);
  renderCurve();
  get("predict").disabled=false;
  get("result-note").textContent="Enter a configuration or load the project example.";
  form.addEventListener("submit",(event)=>{event.preventDefault();estimate();});
  form.addEventListener("input",()=>{exampleLoaded=false;get("example-note").hidden=true;get("price").textContent="—";get("result-note").textContent="Specifications changed. Estimate again to update the price.";});
  get("example").addEventListener("click",()=>{
    for(const [key,value] of Object.entries(example)) {
      const input=form.elements.namedItem(key);
      if(input.type==="checkbox") input.checked=value;
      else input.value=value;
    }
    exampleLoaded=true;
    estimate();
  });
} catch(error) {
  console.error(error);
  get("result-note").textContent="The model could not load. Refresh the page to try again.";
}



