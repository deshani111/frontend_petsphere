import {test,expect} from '@playwright/test';
test('booking cards enforce service and species eligibility without changing the layout',async({page})=>{
 const id='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
 let data={serviceIds:['1'],petIds:[],startDate:null,endDate:null,dropOff:'09:00',pickUp:'17:00',notes:{},petNotes:{},schedules:{}};
 const services=['Boarding','Walking','Grooming','Training'].map((name,i)=>({id:String(i+1),name,description:'Care service',price:i<2?'4000.00':null,unit:'hour',basis:'booking',duration:60,bookable:i<2,reason:i<2?'':"This sitter doesn't provide this service."}));
 await page.route('**/api/bookings/drafts/'+id,route=>{if(route.request().method()==='PATCH'){data=route.request().postDataJSON().data;return route.fulfill({json:{version:1,data}});}return route.fulfill({json:{id,data,version:0,sitterId:'1'}});});
 await page.route('**/api/bookings/options?*',r=>r.fulfill({json:{sitter:{id:'1',name:'Test Sitter'},services,petPolicy:{species:['dog']},availability:{weekly:[],blocked:[]}}}));
 await page.route('**/api/pets',r=>r.fulfill({json:[{pet_id:'1',pet_name:'Cooper',species:'Dog',breed:'Retriever',age:4,weight_kg:'25',photo:null},{pet_id:'2',pet_name:'Misty',species:'Cat',breed:'Cat',age:3,weight_kg:'4',photo:null}]}));
 await page.route('**/api/bookings/quote',r=>r.fulfill({status:400,json:{message:'Complete dates to see the total.'}}));
 await page.goto('/design-preview/booking-form?draftId='+id);
 await expect(page.getByRole('button',{name:/Grooming/})).toBeDisabled();await expect(page.getByRole('button',{name:/Training/})).toBeDisabled();
 await expect(page.getByText("This sitter doesn't provide this service.",{exact:true})).toHaveCount(2);
 await page.getByRole('button',{name:/Walking/}).click();await expect(page.getByRole('button',{name:/Walking/})).toHaveAttribute('aria-pressed','true');await expect(page.getByRole('button',{name:/Boarding/})).toHaveAttribute('aria-pressed','true');
 await page.goto('/design-preview/booking-form/pet?draftId='+id);
 await expect(page.getByRole('button',{name:/Misty/})).toBeDisabled();await expect(page.getByText("This sitter doesn't accept cats.",{exact:true})).toBeVisible();await page.getByRole('button',{name:/Cooper/}).click();await expect(page.getByRole('button',{name:/Cooper/})).toHaveAttribute('aria-pressed','true');
 await expect.poll(()=>data.petIds).toContain('1');
 await page.goto('/design-preview/booking-form/pet?draftId='+id+'&addedPet=2');
 await expect(page.getByText(/Your pet was saved but cannot be selected/)).toBeVisible();
 await expect(page.getByRole('button',{name:/Misty/})).toBeDisabled();
 await expect(page.locator('aside.booking-summary').getByText('Misty',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:/Cooper/})).toHaveAttribute('aria-pressed','true');
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('booking allows pets when the sitter has not configured preferences and warns that confirmation is required',async({page})=>{
 const id='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
 let data={serviceIds:['1'],petIds:[],startDate:null,endDate:null,dropOff:'09:00',pickUp:'17:00',notes:{},petNotes:{},schedules:{}};
 await page.route('**/api/bookings/drafts/'+id,route=>{if(route.request().method()==='PATCH'){data=route.request().postDataJSON().data;return route.fulfill({json:{version:1,data}});}return route.fulfill({json:{id,data,version:0,sitterId:'1'}});});
 await page.route('**/api/bookings/options?*',route=>route.fulfill({json:{sitter:{id:'1',name:'Test Sitter'},services:[{id:'1',name:'Boarding',description:'Care service',price:'4000.00',unit:'night',basis:'booking',duration:60,bookable:true,reason:''}],petPolicy:null,availability:{weekly:[],blocked:[]}}}));
 await page.route('**/api/pets',route=>route.fulfill({json:[{pet_id:'1',pet_name:'Luna',species:'Cat',breed:'Husky',age:2,weight_kg:'4',photo:null}]}));
 await page.route('**/api/bookings/quote',route=>route.fulfill({status:400,json:{message:'Complete dates to see the total.'}}));
 await page.goto('/design-preview/booking-form/pet?draftId='+id);
 await expect(page.getByRole('status').getByText(/booking request will be sent for the sitter to review and confirm/i)).toBeVisible();
 const luna=page.getByRole('button',{name:/Luna/});
 await expect(luna).toBeEnabled();
 await luna.click();
 await expect(luna).toHaveAttribute('aria-pressed','true');
 await expect.poll(()=>data.petIds).toContain('1');
});
