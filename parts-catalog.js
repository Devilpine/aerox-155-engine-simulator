/* Curated reference data. Catalog claims are not validated fitment or dyno results.
   Numeric fields not disclosed by a source deliberately use the existing stock-model estimates. */
(function(g){
'use strict';
const P=g.AeroxPhysics,H=P.hardwareDefaults,stock=P.presets.stock;
const source=(label,url)=>({label,url});
const S={
 jvt:source('JVT S2 seller listing','https://shopee.ph/JVT-Pulley-Set-S2-%28Aerox-Nmax%29-i.1447041144.25246603901'),
 jvtFit:source('JVT 13.5° V1/V2 listing','https://shopee.ph/JVT-PULLEY-SET-FOR-NMAX-V1-V2-AEROX-V1-V2-%2813.5-Degree%29-i.1540331839.42351516204'),
 hirc:source('HIRC Power Development storefront','https://shopee.ph/hircpowerdevelopment'),
 hircDirect:source('HIRC 13.5° pulley listing','https://shopee.ph/HIRC-Pulley-Set-for-Nmax-V1-V2-V3-Aerox-V1-V2-%2813.5-Degree%29-i.143803825.25196442990'),
 tsmp:source('TSMP Aerox/NMAX V1/V2 seller listing','https://shopee.ph/TSMP-PULLEY-SET-NMAX-V1-V2-AEROX-V1-V2-i.148658042.25258848261'),
 tsmpOwner:source('Aerox V2 owner setup (March 2024)','https://www.reddit.com/r/PHMotorcycles/comments/1brbnpm/cvt_tuning_for_aerox_v2/'),
 jvtOwner:source('Aerox V2 owner setup (April 2026)','https://www.reddit.com/r/PHMotorcycles/comments/1sls8d2/nmax_v1_pulley_set_and_suspension/'),
 uma:source('UMA Racing pulley product page','https://umaracing.com/product/cvt-pulley-kit/'),
 uma24:source('UMA 2024 catalog, 02P00920','https://umaracing.com/wp-content/downloads/uma-catalogue-2024.pdf#page=85'),
 uma22:source('UMA 2022 catalog, 02P00870 / 02P00920','https://umaracing.com/wp-content/uploads/2022/11/CATALOGUE-2022.pdf#page=77'),
 umaManual:source('UMA NMAX/NVX installation manual','https://umaracing.com/wp-content/uploads/2022/06/CVT-Pulley-Kit-NVX-User-Manuals.pdf'),
 rs8:source('RS8 Taragsit official product page','https://rs8.com.ph/product/rs8-pulley-set-nmax-aerox-taragsit/'),
 rs8TD:source('RS8 dual-profile torque drive','https://rs8.com.ph/product/rs8-torque-drive-assembly-nmax-aerox-steel/'),
 tsmpTD:source('TSMP torque-drive seller catalog','https://www.lazada.com.ph/tag/tsmp-torque-drive-aerox/'),
 tsmpReview:source('TSMP dual-ramp review (not independent dyno data)','https://www.youtube.com/watch?v=tgZythticHc'),
 b65:source('B65-E7641-00 parts listing','https://www.tmmotorgroup.com/produk?slug=v-belt-b651-544'),
 b65Catalog:source('Yamaha GPD155-A parts catalog','https://www.incolmotos-yamaha.com.co/wp-content/uploads/2021/03/N-MAX-BBE1_2022-Connected.pdf#page=24'),
 malossi:source('Malossi X Special 6117244 product specification','https://www.malossistore.com/en/gb/x-special-belt-dimensions-25x105x902-mm-angle-31-yamaha-aerox-155-ie-4t-lc-2017--6117244-yaae15517-M-P'),
 jvtGears:source('JVT secondary gearing seller catalog','https://www.lazada.com.ph/tag/nmax-v2-gearing-set/'),
 jvtGearAerox:source('Aerox JVT secondary gear listing','https://www.lazada.com.ph/tag/aerox-v2-transmission-gear-set/'),
 force:source('4S1M Racing Force gear variants','https://shopee.ph/RACING-FORCE-4S1M-GEAR-SET-AEROX-NMAX-V2-%2814T-32T-14T-38T-14T-42T-15T40T%29-i.88827816.24660886009'),
 manual:source('GDR155 reference service manual (third-party copy)','https://id.scribd.com/document/642399851/Yamaha-Aerox-155-Buku-Panduan-Reparasi-Service-manual')
};
const groupKeys={pulley:['geometryMode','frontAngle','frontTravel','frontMax','shim','rampAngle','low','high'],belt:['beltLength','beltWidth','beltWedge','beltSlip','centerDistance'],torque:['rearAngle','rearTravel','rearMax','helixAngle','helixRadius','camFeedback'],gear:['gearMode','gearInput','gearFirst','gearPinion','gearOutput','gear']};
const groupBase=group=>Object.fromEntries(groupKeys[group].map(k=>[k,H[k]]));
const part=(id,name,quality,facts,unknown,patch,sources,tune={})=>({id,name,quality,facts,unknown,patch,sources,tune});
const parts={
 pulley:[
  part('stock','Yamaha reference pulley','Reference','GDR155 CVT ratio endpoints used for calibration.','Face angle, ramp slope, axial travel and usable pulley radius are calibrated estimates, not factory drawings.',{},[S.manual]),
  part('jvtS2','JVT S2 / 13.5° pulley','Seller listed','Aerox/NMAX listing advertises a 13.5° face and high ramp.','13.5° is interpreted as face half-angle. High-ramp slope, usable radius and travel not disclosed; reference geometry retained.',{frontAngle:13.5},[S.jvt,S.jvtFit]),
  part('hirc135','HIRC 13.5° stock-engine kit','Seller listed','HIRC storefront lists 13.5° for stock-engine Aerox/NMAX; direct V1/V2 listing.','Advertised degree treated as half-angle. Rollers, springs, actual ramp and sheave travel unspecified; reference values used.',{frontAngle:13.5},[S.hirc,S.hircDirect]),
  part('hirc14','HIRC 14° loaded-engine kit','Seller listed','HIRC storefront lists a 14° kit for loaded/modified engines.','The simulator keeps the stock engine power curve; kit does not add modeled horsepower. Other geometry unknown.',{frontAngle:14},[S.hirc]),
  part('tsmp','TSMP V1/V2 pulley set','Seller listed','Aerox and NMAX V1/V2 fitment advertised.','Aerox-specific face angle, axial travel, diameter and ramp profile not published in retrieved sources. Reference front geometry used.',{},[S.tsmp]),
  part('uma13','UMA Racing kit 02P00920 · 13 g','Manufacturer','UMA product page describes 14° sliding face; 2024 catalog specifies 20 × 12 mm, 13 g rollers.','Other sheave geometry and spring rates unpublished. Washers included in manual; no extra shim assumed.',{frontAngle:14},[S.uma,S.uma24,S.umaManual],{roller:13,rollerMode:0}),
  part('uma11','UMA Racing 02P00870 · 11 g','Manufacturer','2022 catalog specifies NMAX/NVX kit with 20 × 12 mm, 11 g rollers.','Older kit face angle not independently specified; reference 14° and travel retained.',{},[S.uma22],{roller:11,rollerMode:0}),
  part('rs8','RS8 Taragsit pulley','Manufacturer','RS8 states a two-angle face and dual-speed ramp for NMAX/Aerox.','No numeric angle/ramp dimensions available. Single equivalent reference angle/ramp used; dual-profile behavior not measured.',{},[S.rs8])
 ],
 belt:[
  part('stock','Reference V-belt','Reference','Older GDR155 manual belt width 24.1 mm.','846 mm effective pitch length and 28° wedge are model assumptions, not ordering dimensions.',{},[S.manual]),
  part('b65','Yamaha B65-E7641-00','Parts listing','B65 part number cataloged for NMAX, listed for Aerox applications.','Exact pitch length and section dimensions not verified for the specific B65 belt. Reference dimensions retained; verify vehicle model/part number.',{},[S.b65,S.b65Catalog]),
  part('malossi','Malossi X Special 6117244','Manufacturer','25 mm top width, 10.5 mm thickness, 902 mm outside circumference, 31° included angle; Aerox 155 listed.','902 mm is EXTERNAL circumference, not effective pitch length. Keep calibrated 846 mm pitch length until measured. Thickness is informational; wedge mismatch is flagged.',{beltWidth:25,beltWedge:31},[S.malossi]),
  part('jvt','JVT drive belt','Owner-reported','JVT belt appears in a reported JVT/TSMP drivetrain setup.','Specific model, width, pitch length and slip unknown. Reference belt properties retained.',{},[S.tsmpReview])
 ],
 torque:[
  part('stock','Reference torque drive','Reference','Reference secondary pulley and cam calibration.','Actual helix, effective radius and axial travel are estimates.',{},[S.manual]),
  part('tsmp','TSMP dual-ramp torque driver','Owner/seller','TSMP Aerox/NMAX torque drives listed; owner review describes straight and curved tracks.','Track angles, effective radius and measured spring reaction not disclosed. Reference 45° effective helix retained until measured; no automatic profile boost.',{},[S.tsmpTD,S.tsmpReview]),
  part('hirc','HIRC CNC torque drive','Seller listed','HIRC storefront lists a CNC torque-drive for NMAX/Aerox.','Helix angle, sheave stroke and contact dimensions not verified. Reference geometry retained.',{},[S.hirc]),
  part('rs8','RS8 high-speed / steel torque drive','Manufacturer','RS8 official listing specifies two angle profiles for NMAX/Aerox.','Numeric profile values unavailable. Reference equivalent helix retained. Enter measured effective angle in advanced dimensions.',{},[S.rs8TD])
 ],
 gear:[
  part('stock','Reference 13/40 secondary','Reference','Older GDR155 reference reduction (56/16) × (40/13).','Confirm the actual gear counts for your generation.',{},[S.manual]),
  part('jvt1440','JVT 14T / 40T secondary pair','Seller listed','JVT secondary gearing is advertised in 14/40 variant.','Stage 2 interpretation uses 14 driving / 40 driven. Stage 1 stays reference; verify exact fitment and gear assignment.',{gearPinion:14,gearOutput:40},[S.jvtGears,S.jvtGearAerox]),
  part('jvt1442','JVT 14T / 42T secondary pair','Seller listed','JVT secondary gearing is advertised in 14/42 variant.','Stage 2 interpretation uses 14 driving / 42 driven. Stage 1 stays reference; verify actual fit.',{gearPinion:14,gearOutput:42},[S.jvtGears,S.jvtGearAerox]),
  part('force1438','4S1M Racing Force 14T / 38T','Seller listed','Listing offers Aerox/NMAX V2 14T/38T variants.','Stage 2 placement is assumed for calculation; verify actual stage and fitment. Stage 1 stays reference.',{gearPinion:14,gearOutput:38},[S.force]),
  part('force1540','4S1M Racing Force 15T / 40T','Seller listed','Listing offers Aerox/NMAX V2 15T/40T variants.','Stage 2 placement is assumed for calculation; verify actual stage and fitment. Stage 1 stays reference.',{gearPinion:15,gearOutput:40},[S.force])
 ]
};
const baseSelection={pulley:'stock',belt:'stock',torque:'stock',gear:'stock'};
const setup=(id,name,selection,tune,note,sources=[])=>({id,name,selection:{...baseSelection,...selection},tune,note,sources});
const setups=[
 setup('oem','Yamaha reference (stock)',{}, {},'Reference hardware and uniform 13 g rollers with stock spring classes.'),
 setup('jvt','JVT S2 13.5° · pulley only',{pulley:'jvtS2'}, {},'Seller-listed angle, stock-model belt, rear drive, gearing and tune.'),
 setup('jvtOwner','JVT · owner-reported 13 g setup',{pulley:'jvtS2'},{roller:13,rollerMode:0,center:1500,clutch:1000},'An Aerox V2 owner reported 13 g, 1500 center and 1000 clutch. S2 13.5° is a separately listed product assumption; exact owner pulley version unknown.',[S.jvtOwner]),
 setup('hirc','HIRC 13.5° · stock-engine kit',{pulley:'hirc135'}, {},'Advertised 13.5° angle with reference rollers/spring estimates; not an assertion of the kit contents.'),
 setup('hirc14','HIRC 14° · loaded-engine kit',{pulley:'hirc14'}, {},'14° kit type is listed for modified engines. The simulated engine remains stock unless separately calibrated.'),
 setup('tsmp','TSMP · owner-reported 10/11 g hybrid',{pulley:'tsmp',belt:'b65'},{roller:10,rollerB:11,rollerMode:1,rollerCount:3,center:1200,clutch:1000,shim:.5},'A V2 owner reported TSMP, 10/11 g, B65, 1200 center, 1000 clutch and a 0.5 mm washer. Alternating 3+3 is a simulation assumption; owner also reported aftermarket exhaust, whose power is NOT modeled. Pulley geometry unknown.',[S.tsmpOwner]),
 setup('uma13','UMA 02P00920 · 13 g',{pulley:'uma13'}, {},'14° sliding face and 13 g supplied roller size from UMA sources. Stock-model spring and other geometry assumptions.'),
 setup('uma11','UMA 02P00870 · 11 g',{pulley:'uma11'}, {},'11 g kit from 2022 UMA catalog; face angle/ramp dimensions retained as reference assumptions.'),
 setup('rs8','RS8 Taragsit · pulley only',{pulley:'rs8'}, {},'Official two-angle/dual-ramp kit; numerical ramp profile is not published, so reference geometry and tune are used.'),
 setup('mixed','JVT + TSMP dual ramp · 11 g owner build',{pulley:'jvtS2',belt:'jvt',torque:'tsmp'},{roller:11,rollerMode:0,center:1200,clutch:1000},'A video review reports JVT V2 pulley, JVT belt, TSMP TD, 11 g, 1200 center and 1000 clutch. The S2 face angle is a separate listing assumption; belt and cam geometry unknown. No reported road-test speeds are imported.',[S.tsmpReview])
];
function getPart(group,id){return parts[group]?.find(x=>x.id===id)||parts[group][0]}
function getSetup(id){return setups.find(x=>x.id===id)}
function applyPart(params,group,id){const x=getPart(group,id);return {...params,...groupBase(group),...x.patch,...x.tune}}
function buildPreset(params,id){const x=getSetup(id);if(!x)return {...params};let out=P.stockParams(params);for(const [group,partId] of Object.entries(x.selection))out=applyPart(out,group,partId);return {...out,...x.tune}}
function sanitizeSelection(raw){return Object.fromEntries(Object.keys(baseSelection).map(group=>[group,parts[group].some(x=>x.id===raw?.[group])?raw[group]:'stock']))}
g.AeroxCatalog={parts,setups,baseSelection,groupKeys,getPart,getSetup,applyPart,buildPreset,sanitizeSelection};
})(typeof window!=='undefined'?window:globalThis);
