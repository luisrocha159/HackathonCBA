import {useEffect,useState} from 'react'
import {registerSW} from 'virtual:pwa-register'
const labels={es:['Nueva versión disponible','Actualizar ahora'],en:['New version available','Update now']}
export function UpdateNotice(){
 const [refresh,setRefresh]=useState<null|(()=>Promise<void>)>(null)
 useEffect(()=>{const update=registerSW({immediate:true,onNeedRefresh(){setRefresh(()=>()=>update(true))}})},[])
 const [message,action]=labels[document.documentElement.lang==='en'?'en':'es']
 return refresh ? <aside className="network" role="status">{message} <button onClick={()=>void refresh()}>{action}</button></aside> : null
}
