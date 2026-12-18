'use strict';
// Dependency-free, reproducible Xcode project. No account/team/certificate is embedded.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../ios'),objects=new Map();
const id=name=>crypto.createHash('sha1').update('rune-ios-'+name).digest('hex').slice(0,24).toUpperCase();
const q=value=>JSON.stringify(String(value));
const list=values=>'('+values.join(',')+(values.length?',':'')+')';
function add(name,isa,fields){objects.set(name,{isa,...fields});return id(name);}
function ref(name,type,file){return add(name,'PBXFileReference',{lastKnownFileType:q(type),path:q(file),sourceTree:q('<group>')});}
const shared=[ref('delegate','sourcecode.swift','AppDelegate.swift'),ref('scene','sourcecode.swift','SceneDelegate.swift'),ref('controller','sourcecode.swift','GameViewController.swift'),ref('info','text.plist.xml','Info.plist'),ref('privacy','text.xml','PrivacyInfo.xcprivacy')];
const sharedGroup=add('sharedGroup','PBXGroup',{children:list(shared),path:q('Shared'),sourceTree:q('<group>')});
const productRefs=[],targetIds=[],variantGroups=[];
const config=(name,settings)=>add(name,'XCBuildConfiguration',{buildSettings:'{'+Object.entries(settings).map(([k,v])=>k+' = '+q(v)+';').join('\n')+'}',name:q(name.endsWith('Debug')?'Debug':'Release')});
const configs=(name,ids)=>add(name,'XCConfigurationList',{buildConfigurations:list(ids),defaultConfigurationIsVisible:'0',defaultConfigurationName:q('Release')});
for(const flavor of ['Magic','Kids']){
 const name=flavor==='Magic'?'RunSavaslari':'MatematikKosusu';
 const product=add(flavor+'Product','PBXFileReference',{explicitFileType:q('wrapper.application'),includeInIndex:'0',path:q(name+'.app'),sourceTree:q('BUILT_PRODUCTS_DIR')});productRefs.push(product);
 const folder=ref(flavor+'Game','folder','Game'),assets=ref(flavor+'Assets','folder.assetcatalog','Assets.xcassets');
 variantGroups.push(add(flavor+'Group','PBXGroup',{children:list([folder,assets]),path:q(flavor),sourceTree:q('<group>')}));
 const sourceRefs=['delegate','scene','controller'].map(src=>add(flavor+src+'Build','PBXBuildFile',{fileRef:id(src)}));
 const resources=[folder,assets,id('privacy')].map((file,i)=>add(flavor+'Resource'+i,'PBXBuildFile',{fileRef:file}));
 const sourcesPhase=add(flavor+'Sources','PBXSourcesBuildPhase',{buildActionMask:'2147483647',files:list(sourceRefs),runOnlyForDeploymentPostprocessing:'0'});
 const frameworks=add(flavor+'Frameworks','PBXFrameworksBuildPhase',{buildActionMask:'2147483647',files:'()',runOnlyForDeploymentPostprocessing:'0'});
 const resourcesPhase=add(flavor+'Resources','PBXResourcesBuildPhase',{buildActionMask:'2147483647',files:list(resources),runOnlyForDeploymentPostprocessing:'0'});
 const settings={PRODUCT_NAME:name,PRODUCT_BUNDLE_IDENTIFIER:'com.yigitmmc.runsavaslari'+(flavor==='Kids'?'.matematik':''),APP_DISPLAY_NAME:flavor==='Kids'?'Matematik Koşusu':'Rün Savaşları',INFOPLIST_FILE:'Shared/Info.plist',GENERATE_INFOPLIST_FILE:'NO',CODE_SIGN_STYLE:'Automatic',DEVELOPMENT_TEAM:'',MARKETING_VERSION:'0.9.6',CURRENT_PROJECT_VERSION:'102',ASSETCATALOG_COMPILER_APPICON_NAME:'AppIcon',TARGETED_DEVICE_FAMILY:'1,2',SUPPORTED_PLATFORMS:'iphoneos iphonesimulator',SUPPORTS_MACCATALYST:'NO',SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD:'NO',SWIFT_VERSION:'5.0',IPHONEOS_DEPLOYMENT_TARGET:'15.0',LD_RUNPATH_SEARCH_PATHS:'$(inherited) @executable_path/Frameworks'};
 const conf=configs(flavor+'Configs',[config(flavor+'Debug',{...settings,SWIFT_OPTIMIZATION_LEVEL:'-Onone',SWIFT_ACTIVE_COMPILATION_CONDITIONS:'DEBUG'}),config(flavor+'Release',{...settings,SWIFT_OPTIMIZATION_LEVEL:'-O',SWIFT_COMPILATION_MODE:'wholemodule'})]);
 const target=add(flavor+'Target','PBXNativeTarget',{buildConfigurationList:conf,buildPhases:list([sourcesPhase,frameworks,resourcesPhase]),buildRules:'()',dependencies:'()',name:q(name),productName:q(name),productReference:product,productType:q('com.apple.product-type.application')});targetIds.push(target);
 const schemes=path.join(root,'RunSavaslari.xcodeproj/xcshareddata/xcschemes');fs.mkdirSync(schemes,{recursive:true});
 const buildable=`<BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="${target}" BuildableName="${name}.app" BlueprintName="${name}" ReferencedContainer="container:RunSavaslari.xcodeproj"/>`;
 fs.writeFileSync(path.join(schemes,name+'.xcscheme'),`<?xml version="1.0" encoding="UTF-8"?>\n<Scheme LastUpgradeVersion="1600" version="1.3"><BuildAction parallelizeBuildables="YES" buildImplicitDependencies="YES"><BuildActionEntries><BuildActionEntry buildForTesting="YES" buildForRunning="YES" buildForProfiling="YES" buildForArchiving="YES" buildForAnalyzing="YES">${buildable}</BuildActionEntry></BuildActionEntries></BuildAction><LaunchAction buildConfiguration="Debug" selectedDebuggerIdentifier="Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier="Xcode.IDEFoundation.Launcher.LLDB" launchStyle="0" useCustomWorkingDirectory="NO" ignoresPersistentStateOnLaunch="NO" debugDocumentVersioning="YES" allowLocationSimulation="YES"><BuildableProductRunnable runnableDebuggingMode="0">${buildable}</BuildableProductRunnable></LaunchAction><ProfileAction buildConfiguration="Release" shouldUseLaunchSchemeArgsEnv="YES" savedToolIdentifier="" useCustomWorkingDirectory="NO" debugDocumentVersioning="YES"><BuildableProductRunnable runnableDebuggingMode="0">${buildable}</BuildableProductRunnable></ProfileAction><AnalyzeAction buildConfiguration="Debug"/><ArchiveAction buildConfiguration="Release" revealArchiveInOrganizer="YES"/></Scheme>\n`);
}
const products=add('products','PBXGroup',{children:list(productRefs),name:q('Products'),sourceTree:q('<group>')});
const main=add('main','PBXGroup',{children:list([sharedGroup,...variantGroups,products]),sourceTree:q('<group>')});
const projectSettings={SDKROOT:'iphoneos',IPHONEOS_DEPLOYMENT_TARGET:'15.0',CLANG_ENABLE_MODULES:'YES',CLANG_ENABLE_OBJC_ARC:'YES',SWIFT_VERSION:'5.0',ENABLE_USER_SCRIPT_SANDBOXING:'YES',GCC_C_LANGUAGE_STANDARD:'gnu17'};
const projectConfigs=configs('projectConfigs',[config('projectDebug',{...projectSettings,DEBUG_INFORMATION_FORMAT:'dwarf',ONLY_ACTIVE_ARCH:'YES'}),config('projectRelease',{...projectSettings,DEBUG_INFORMATION_FORMAT:'dwarf-with-dsym',VALIDATE_PRODUCT:'YES'})]);
const project=add('project','PBXProject',{attributes:'{BuildIndependentTargetsInParallel = YES; LastUpgradeCheck = 1600;}',buildConfigurationList:projectConfigs,compatibilityVersion:q('Xcode 14.0'),developmentRegion:q('tr'),hasScannedForEncodings:'0',knownRegions:'(tr,en,Base,)',mainGroup:main,productRefGroup:products,projectDirPath:q(''),projectRoot:q(''),targets:list(targetIds)});
let result='// !$*UTF8*$!\n{archiveVersion = 1; classes = {}; objectVersion = 56; objects = {\n';
for(const [name,obj]of objects)result+=id(name)+' = {\n'+Object.entries(obj).map(([key,value])=>key+' = '+value+';').join('\n')+'\n};\n';
result+='}; rootObject = '+project+'; }\n';
fs.writeFileSync(path.join(root,'RunSavaslari.xcodeproj/project.pbxproj'),result);
console.log('İki iOS hedefi hazır: RunSavaslari, MatematikKosusu.');
