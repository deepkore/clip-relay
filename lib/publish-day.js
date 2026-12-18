export const publishTimezone='America/New_York';

const formatter=new Intl.DateTimeFormat('en-US',{
  timeZone:publishTimezone,
  year:'numeric',
  month:'2-digit',
  day:'2-digit'
});

export function publishDay(value){
  const parts=Object.fromEntries(formatter.formatToParts(new Date(value)).map(({type,value})=>[type,value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
