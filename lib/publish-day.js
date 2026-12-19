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

export function previousMonthDay(value){
  const [year,month,day]=publishDay(value).split('-').map(Number);
  const targetYear=month===1?year-1:year;
  const targetMonth=month===1?12:month-1;
  const daysInTargetMonth=new Date(Date.UTC(targetYear,targetMonth,0)).getUTCDate();
  const targetDay=Math.min(day,daysInTargetMonth);
  return `${targetYear}-${String(targetMonth).padStart(2,'0')}-${String(targetDay).padStart(2,'0')}`;
}
