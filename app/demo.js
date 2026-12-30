import {shop,view,apply} from './api/store/engine.js'
import {ensure} from './api/store/retail.js'
export function playground(){
 let u={userId:'example',email:'admin@exemple.invalid'},s=shop(u.userId,'Boutique exemple')
 s.town='Fianarantsoa'
 s.products=[['Routeur Horizon','Réseau',14,85000,60000],['Câble réseau','Accessoires',150,1500,900],['Kit découverte','Pack',0,120000,69000],['Caméra intérieure','Surveillance',2,95000,62000],['Assistance à domicile','Services',0,30000,10000]].map(([name,cat,qty,price,cost],i)=>({id:'P00'+(i+1),name,cat,qty,base:qty,price,cost,unit:i===1?'m':'pièce',limit:3,kind:i===2?'Pack':i===4?'Service':'Physique',parts:i===2?[{pid:'P001',qty:1},{pid:'P002',qty:10}]:[],visible:false}))
 s.contacts=[{id:'A',type:'Client',name:'Client exemple',phone:'—'},{id:'B',type:'Fournisseur Chine',name:'Fournisseur exemple',phone:'—'}]
 ensure(s).plans.push({id:'test',name:'Découverte',devices:3,volume:'Illimité',period:'30',amount:49000})
 let d={owner:'platform',shops:[s],requests:[],seen:[],ads:[]},rev=0
 return a=>{
 if(a){let copy=structuredClone(d);apply(copy,u,{...a,sid:a.sid||s.id,token:a.token||crypto.randomUUID()});d=copy;rev++}
 return {...view(d,u),demo:true,rev}
 }
}
