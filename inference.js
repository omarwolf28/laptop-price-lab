export function predict(model, spec) {
  const number = (key) => spec[key] == null || spec[key] === "" ? NaN : Number(spec[key]);
  const inches = number("Inches");
  const raw = {
    Inches: inches,
    ppi: Math.hypot(number("width"), number("height")) / inches,
    IPS: Number(Boolean(spec.IPS)),
    Touchscreen: Number(Boolean(spec.Touchscreen)),
    cpu_ghz: number("cpu_ghz"),
    ram_gb: number("ram_gb"),
    weight_kg: number("weight_kg"),
    SSD_gb: number("SSD_gb"),
    HDD_gb: number("HDD_gb"),
    Hybrid_gb: number("Hybrid_gb"),
    "Flash Storage_gb": number("Flash Storage_gb"),
  };
  const { names, median, mean, scale } = model.numeric;
  let values = names.map((key,i) => Math.fround(((Number.isFinite(raw[key]) ? raw[key] : median[i]) - mean[i])/scale[i]));
  for (const category of model.categorical) {
    const value = spec[category.name] || category.mode;
    const index = Object.hasOwn(category.values,value) ? category.values[value] : category.values.__unknown__;
    values.push(...Array.from({length:category.width},(_,i)=>Number(i===index)));
  }
  model.layers.forEach(({weights,bias},i) => {
    const next = bias.map((offset,j) => {
      const sum = values.reduce((total,value,k)=>total+value*weights[k][j],offset);
      return Math.fround(i === model.layers.length-1 ? sum : Math.max(0,sum));
    });
    values = next;
  });
  return values[0] * model.scale;
}

export const example = {
  Company:"Lenovo",TypeName:"Notebook",Inches:15.6,width:1920,height:1080,
  IPS:true,Touchscreen:false,cpu_family:"AMD Ryzen 5",cpu_ghz:2.8,
  gpu_vendor:"AMD",gpu_tier:"Radeon",os_family:"Windows",ram_gb:16,
  weight_kg:"",SSD_gb:512,HDD_gb:0,Hybrid_gb:0,"Flash Storage_gb":0,
};

