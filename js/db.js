
(()=>{const c=window.supabase.createClient(STACK_CONFIG.supabaseUrl,STACK_CONFIG.supabaseKey);
window.DB={c,
session:async()=> (await c.auth.getSession()).data.session,
user:async()=> (await c.auth.getUser()).data.user,
signIn:(email,password)=>c.auth.signInWithPassword({email,password}),
signUp:(email,password)=>c.auth.signUp({email,password}),
signOut:()=>c.auth.signOut(),
list:async(t,o='created_at')=>{let {data,error}=await c.from(t).select('*').order(o,{ascending:false});if(error)throw error;return data},
add:async(t,r)=>{let u=await DB.user();if(!u)throw Error('ログインが必要です');let {data,error}=await c.from(t).insert({...r,user_id:u.id}).select().single();if(error)throw error;return data},
upd:async(t,id,r)=>{let {data,error}=await c.from(t).update(r).eq('id',id).select().single();if(error)throw error;return data},
del:async(t,id)=>{let {error}=await c.from(t).delete().eq('id',id);if(error)throw error},
alloc:async(r)=>{let u=await DB.user();let {data,error}=await c.from('allocation_settings').upsert({...r,user_id:u.id},{onConflict:'user_id'}).select().single();if(error)throw error;return data}
}})();
