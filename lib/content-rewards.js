export function campaignPage(input) {
  let url;
  try { url = new URL(input); } catch { return null; }
  if (url.origin !== 'https://contentrewards.com' || url.username || url.password) return null;
  const match = /^\/c\/campaigns\/([a-z\d-]+)\/?$/i.exec(url.pathname);
  return match ? url.origin + '/c/campaigns/' + match[1] : null;
}

export function campaignAvailability(html,campaignUrl){
  const campaign=campaignPage(campaignUrl);
  if(!campaign || typeof html!=='string')return null;
  const id=campaign.split('/').at(-1);
  const quote='\\"';
  const marker=quote+'id'+quote+':'+quote+id+quote;
  const start=html.indexOf(marker);
  if(start<0)return null;
  // The public page embeds the campaign record in its server-rendered data.
  // Limit reads to that record so another campaign on the page cannot match.
  const record=html.slice(start,start+20000);
  const field=name=>{
    const key=quote+name+quote+':';
    const at=record.indexOf(key);
    if(at<0)return null;
    const value=record.slice(at+key.length);
    if(value.startsWith(quote))return value.slice(quote.length).split(quote)[0];
    return /^\d+/.exec(value)?.[0] ?? null;
  };
  const status=field('status');
  const budget=field('budgetCents'),spent=field('budgetSpentCents');
  if(!status || budget===null || spent===null)return null;
  const budgetCents=Number(budget),spentCents=Number(spent);
  if(!Number.isSafeInteger(budgetCents) || budgetCents<=0 || !Number.isSafeInteger(spentCents) || spentCents<0)return null;
  return {status,budgetCents,spentCents,remainingCents:budgetCents-spentCents};
}

export async function requireCampaignsAvailable(urls){
  for(const campaignUrl of urls){
    const campaign=campaignPage(campaignUrl);
    if(!campaign)throw Object.assign(Error('Invalid Content Rewards campaign URL.'),{status:400});
    let availability;
    try{
      const response=await fetch(campaign,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000),headers:{Accept:'text/html'}});
      if(!response.ok || !response.headers.get('content-type')?.includes('text/html'))throw Error('Campaign page unavailable');
      availability=campaignAvailability(await response.text(),campaign);
    }catch{
      throw Object.assign(Error('Could not verify the Content Rewards campaign status. Publishing was not started.'),{status:503});
    }
    if(!availability)throw Object.assign(Error('Could not verify the Content Rewards campaign budget. Publishing was not started.'),{status:503});
    if(availability.status!=='active' || availability.remainingCents<=0){
      throw Object.assign(Error('Content Rewards campaign is '+availability.status+' or out of budget. Publishing was not started: '+campaign),{status:409});
    }
  }
}
