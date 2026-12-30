// The private Sites gateway supplies the authenticated e-mail, including on
// mobile requests that lack the optional site-specific identifier.
export function ownerSession(identity, headers, ownerEmail) {
 const trustedEmail=(headers.get('oai-authenticated-user-email')||'').trim().toLowerCase()
 const verifiedOwner=!!ownerEmail && !!trustedEmail && trustedEmail===ownerEmail.trim().toLowerCase()
 if(identity?.userId) return {...identity,verifiedOwner}
 if(!verifiedOwner || headers.get('oai-authenticated-user-id'))return null
 return {email:trustedEmail,verifiedOwner:true,userId:null}
}

// Mobile sessions may carry only the email verified by the Sites gateway.
// Never resolve an arbitrary email to a shop or promote it to the platform owner.
export function invitedSession(headers,d,ownerEmail){
 const email=(headers.get('oai-authenticated-user-email')||'').trim().toLowerCase()
 if(!email||!ownerEmail||headers.get('oai-authenticated-user-id')||email===ownerEmail.trim().toLowerCase())return null
 const shops=d.shops.filter(s=>s.adminEmail===email)
 if(!shops.length)return null
 const owners=new Set(shops.map(s=>s.owner).filter(Boolean))
 if(owners.has(d.owner)||owners.size>1)return null
 const userId=owners.size?[...owners][0]:'invited:'+email
 return {email,userId,verifiedOwner:false}
}
