import { test, expect } from '@playwright/test';
test('dated attendance matrix edits each participant independently and refreshes mobile reports', async ({page}) => {
 const id='11111111-1111-4111-8111-111111111111';
 const trainee={id:'t',name:'חניך בדיקה'},mentor={id:'m',name:'חונך בדיקה'};
 const members=[{id:'at',userId:'t',user:trainee,checkedIn:false,attendanceManual:false,notes:''},{id:'am',userId:'m',user:mentor,checkedIn:true,attendanceManual:false,notes:''}];
 let mobileEnded=false;
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.pathname==='/auth/me')return route.fulfill({json:{userId:'admin',name:'מנהל',roles:[{roleId:10000,branchId:'branch-a'}],activeBranch:'branch-a'}});
  if(u.pathname===`/recurring-activities/${id}`)return route.fulfill({json:{activity:{id,branch_id:'branch-a',activity_year:2026,name:'משחקייה',kind:'playroom'},roster:members,candidates:[{id:'t',roleId:2},{id:'m',roleId:1}],participants:{paired:[]},sessions:[{date:'2026-12-13',topic:'יצירה'},{date:'2026-12-06'}]}});
  if(u.pathname==='/mentor-assignment/branch-a')return route.fulfill({json:[{id:'pair',traineeId:'t',mentorId:'m',isActive:true}]});
  if(u.pathname.endsWith('/attendance'))return route.fulfill({json:members.map(m=>({...m,...(m.userId==='m'?{reports:[{id:'report',startTime:'2026-12-13T10:00:00Z',endTime:mobileEnded?'2026-12-13T11:00:00Z':null,durationMinutes:mobileEnded?60:null}]}:{})}))});
  if(u.pathname.endsWith('/actions')){const body=route.request().postDataJSON();expect(body.userId).toBe('t');expect(body.date).toBe('2026-12-06');Object.assign(members[0],{checkedIn:body.present,notes:body.notes,attendanceManual:true});return route.fulfill({json:members});}
  if(u.hostname!=='127.0.0.1'&&u.hostname!=='etlaasot-client-dev-dev.up.railway.app')return route.fulfill({json:[]});return route.continue();
 });
 await page.goto(`/administration/activities/recurring/${id}`);
 await page.getByRole('tab',{name:'נוכחות',exact:true}).click();
 const table=page.getByRole('table',{name:'מעקב נוכחות לפי מפגשים'});
 await expect(table.getByRole('columnheader')).toHaveText(['חניך','חונך','הסעות','6.12.2026','יצירה13.12.2026']);
 await table.screenshot({path:'C:/Users/User/Et-Laasot-2/.tmp/attendance-matrix-preview.png'});
 await page.getByRole('button',{name:'חניך חניך בדיקה 2026-12-06',exact:true}).click();
 await page.getByLabel('סיבת היעדרות / הערות').fill('מחלה');
 await page.getByRole('button',{name:'שמירה',exact:true}).click();
 await expect(table.getByRole('button',{name:'חניך חניך בדיקה 2026-12-06',exact:true})).toContainText('מחלה');
 expect(members[1].checkedIn).toBe(true);
 mobileEnded=true;
 await expect(table.getByText('60 דקות',{exact:false}).first()).toBeVisible({timeout:12000});
 await expect(table.getByRole('button',{name:'חניך חניך בדיקה 2026-12-06',exact:true})).toContainText('תיקון ידני');
});
