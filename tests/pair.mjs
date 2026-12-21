import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath:process.env.BROWSER_PATH,
  args:["--enable-unsafe-swiftshader"],
});
const base = process.env.TEST_URL;
async function open(url, mobile=false) {
  const page = await browser.newPage({viewport:mobile?{width:390,height:844}:{width:980,height:640}});
  if (process.env.RELAY_ONLY) await page.addInitScript(() => { window.RTCPeerConnection = undefined; });
  page.on("pageerror", e=>console.error(e.message));
  page.on("websocket", ws=>ws.on("socketerror", e=>console.error(e)));
  await page.addInitScript(()=>{localStorage.rallyOptions=JSON.stringify({theme:"Realistic",quality:"Low",best:3,debug:false})});
  await page.goto(url,{timeout:60000});
  return page;
}
const click=(p,name)=>p.getByRole("button",{name,exact:true}).click();
async function enable(p) {
  await p.evaluate(()=>{
    for(const c of [DeviceOrientationEvent,DeviceMotionEvent]) Object.defineProperty(c,"requestPermission",{value:async()=>"granted"});
    window.lift=0;
    setInterval(()=>{
      dispatchEvent(new DeviceOrientationEvent("deviceorientation",{alpha:0,beta:0,gamma:0}));
      dispatchEvent(new DeviceMotionEvent("devicemotion",{acceleration:{x:0,y:0,z:window.lift}}));
    },16);
  });
  await click(p,"Enable Motion");
  await p.waitForTimeout(250);
  await click(p,"Calibrate");
}
try {
  const a=await open(base);
  await click(a,"Play Online");
  await click(a,"Create Room");
  const b=await open(await a.locator(".url").innerText());
  const pcs=[a,b];
  const urls=await Promise.all(pcs.map(p=>p.locator(".pair-link").evaluate(e=>e.href)));
  assert.notEqual(urls[0],urls[1]);
  const phones=await Promise.all(urls.map(u=>open(u,true)));
  await Promise.all(phones.map(enable));
  await Promise.all(pcs.map(p=>p.locator(".connected").waitFor()));
  console.log("Paired", await Promise.all(pcs.map(p=>p.locator(".connected").innerText())));
  await phones[0].reload();
  await a.locator(".qr").waitFor();
  await enable(phones[0]);
  await a.locator(".connected").waitFor();
  console.log("Phone reconnected");
  await click(b,"Ready");
  await click(a,"Start Match");
  await Promise.all(pcs.map(p=>p.locator(".court canvas").waitFor({timeout:60000})));
  await a.waitForTimeout(1600);
  await phones[0].evaluate(()=>window.lift=12);
  await phones[0].waitForTimeout(230);
  await phones[0].evaluate(()=>window.lift=0);
  await Promise.all(pcs.map(p=>p.waitForFunction(()=>document.querySelector(".score b")?.textContent?.includes("1"),null,{timeout:45000})));
  const scores=await Promise.all(pcs.map(p=>p.locator(".score b").innerText()));
  console.log("First point",scores);
  assert.equal(scores[0],scores[1].split(" : ").reverse().join(" : "));
} catch(e) {
  for(const c of browser.contexts()) for(const p of c.pages())console.log((await p.locator("body").innerText()).slice(-225));
  throw e;
} finally {await browser.close()}
