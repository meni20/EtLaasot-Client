import {test,expect} from '@playwright/test';
for(const kind of ['playroom','home-mentoring']) {
 test(`configured ${kind} registration and dated attendance`,async({page})=>{
  const id='11111111-1111-4111-8111-111111111111';
  const activity={id,branch_id:'branch-a',activity_year:2026,name:'פעילות בדיקה',weekday:1,kind,archived:false};
  const detail={activity,roster:[] as object[],participants:{paired:[]},candidates:[{id:'22222222-2222-4222-8222-222222222222',name:'חניך קיים',roleId:2}],sessions:[] as {date:string}[]};
  let attended=false;
  let sessionMembers:object[]=[];
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.pathname==='/auth/me')return route.fulfill({json:{userId:'admin',name:'מנהל',roles:[{roleId:10000,branchId:'branch-a',branchName:'סניף א'}],activeBranch:'branch-a'}});
   if(url.pathname==='/recurring-activities')return route.fulfill({json:[activity]});
   if(url.pathname===`/recurring-activities/${id}`)return route.fulfill({json:detail});
   if(url.pathname===`/recurring-activities/${id}/attendance`)return route.fulfill({json:sessionMembers});
   if(url.pathname.startsWith('/mentor-assignment/')||url.pathname.startsWith('/user/get-all-'))return route.fulfill({json:[]});
   if(url.pathname.endsWith('/actions')){
    const body=route.request().postDataJSON();
    const member={id:'member',userId:detail.candidates[0].id,user:{name:'חניך קיים'},checkedIn:body.present??false};
    if(body.action==='register')detail.roster=[member];
    if(body.action==='attendance'){expect(body.date).toBe('2026-12-06');attended=true;}
    if(body.action==='session'||body.action==='attendance')sessionMembers=[member];
    if(body.action==='session')detail.sessions=[{date:body.date}];
    return route.fulfill({json:body.action==='session'||body.action==='attendance'?[member]:{}});
   }
   if(url.hostname!=='127.0.0.1')return route.fulfill({json:[]});
   return route.continue();
  });
  await page.goto(`/administration/activities/recurring/${id}`);
  await expect(page.getByRole('heading',{name:'פעילות בדיקה · 2026'})).toBeVisible();
  await expect(page.getByRole('tab')).toHaveCount(kind==='playroom'?7:5);
  await page.getByLabel('משתתף קיים').click();
  await page.getByRole('option',{name:'חניך קיים · חניך'}).click();
  await page.getByRole('button',{name:'הוספה',exact:true}).click();
  await expect(page.getByText('חניך קיים',{exact:true})).toBeVisible();
  await page.getByRole('tab',{name:'נוכחות',exact:true}).click();
  await page.getByLabel('תאריך מפגש').fill('2026-12-06');
  await page.getByRole('button',{name:'פתיחה / יצירת מפגש'}).click();
  await page.getByRole('button',{name:'חניך חניך קיים 2026-12-06',exact:true}).click();
  await page.getByRole('checkbox',{name:'נוכח/ת',exact:true}).check();
  await page.getByRole('button',{name:'שמירה',exact:true}).click();
  await expect.poll(()=>attended).toBe(true);
  await expect(page.getByRole('button',{name:'חניך חניך קיים 2026-12-06',exact:true})).toContainText('נוכח/ת');
 });
}
