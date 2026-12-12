// Live read-only check. Do not print API keys or database response bodies.
global.window={};
require('../config.js');
const {url,key}=window.PORTAL_CONFIG;
(async()=>{
 if(!url||!key){console.log('No deployed Supabase configuration');return}
 if(!key.startsWith('sb_publishable_'))throw Error('Expected public publishable key');
 const headers={apikey:key};
 const settings=await fetch(url+'/auth/v1/settings',{headers});
 if(!settings.ok)throw Error('Auth settings HTTP '+settings.status);
 const auth=await settings.json();
 console.log('Live Supabase Auth endpoint reachable; signup disabled:',auth.disable_signup??'not reported');
 const result=await fetch(url+'/rest/v1/portal_state?select=revision&limit=1',{headers});
 if(![401,403].includes(result.status))throw Error('Expected anonymous database access denied; HTTP '+result.status);
 const body=await result.json();
 if(body.code!=='42501')throw Error('Anonymous denial not verified as database permission error: '+(body.code||'unknown'));
 console.log('Live anonymous database access denied (SQLSTATE 42501)');
})().catch(e=>{console.error(e.message);process.exitCode=1});
