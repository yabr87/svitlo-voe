(function(){
 'use strict';
 try {
  var account=__SVITLO_ACCOUNT_JSON__;
  if(location.hostname!=='disconnection.voe.com.ua')return {waiting:true};
  if(!/^\d{4,20}$/.test(account))throw Error('Некоректний особовий рахунок.');
  var radio=document.querySelector('input[name="type"][value="account"]'),input=document.querySelector('#gpvValue');
  if(!radio||!input)return {waiting:true,challenge:/cloudflare|перевірк[аи] безпеки|підтвердьте/i.test(document.body?document.body.innerText:'')};
  var s=window.__svitloWidgetSync;
  if(!s||s.account!==account){if(s&&s.observer)s.observer.disconnect();s=window.__svitloWidgetSync={account:account,stage:0,changed:false};}
  if(s.stage===0){
   radio.click();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,account);
   input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));
   var button=document.querySelector('#directSearch button[type="submit"]');if(!button)throw Error('Сайт змінив форму пошуку.');
   s.observer=new MutationObserver(function(records){if(records.some(function(r){return (r.target.closest&&r.target.closest('#gpvResult'))||Array.from(r.addedNodes).some(function(n){return n.id==='gpvResult'||(n.querySelector&&n.querySelector('#gpvResult'));});}))s.changed=true;});
   s.observer.observe(document.body,{childList:true,subtree:true,characterData:true});s.stage=1;button.click();return {waiting:true};
  }
  if(!s.changed)return {waiting:true};
  if(input.value!==account)throw Error('Рахунок у формі змінився. Натисни «Оновити» ще раз.');
  var result=document.querySelector('#gpvResult');if(!result)return {waiting:true};
  var full=(result.innerText||result.textContent||'').trim();if(!full||/завантаж/i.test(full))return {waiting:true};
  var h=result.querySelector('h3'),queue=h?h.textContent.trim():'';
  var lines=full.split('Часові проміжки')[0].replace(queue,'').split(/\n+/).map(function(x){return x.trim();}).filter(Boolean);
  var message=lines.filter(function(line,i){return !i||line!==lines[i-1];}).join('\n');
  var emergency=/Аварійне відключення/i.test(message),table=result.querySelector('.gpv-table');
  var noActiveOutages=!table&&!emergency&&/Активних\s+відключень\s+не\s+знайдено/i.test(full)&&!/помилк|некоректн|невірн/i.test(full);
  if(!table&&!noActiveOutages){if(/не знайден|помилк|некоректн|невірн/i.test(full))throw Error(full.slice(0,400));if(!emergency)return {waiting:true};if(!s.emergencySince)s.emergencySince=Date.now();if(Date.now()-s.emergencySince<10000)return {waiting:true};}
  var cells=result.querySelectorAll('.gpv-table > .gpv-cell'),days=[],day=null,hour=0;
  for(var k=0;k<cells.length;k++){
   var c=cells[k];if(c.classList.contains('head'))continue;
   if(c.classList.contains('legend')){if(day&&hour!==24)throw Error('Неповна таблиця графіка.');day={label:c.textContent.trim(),periods:[]};days.push(day);hour=0;continue;}
   if(!day||!c.classList.contains('cell'))continue;if(hour>=24)throw Error('Невідомий формат таблиці.');
   var fills=c.querySelectorAll('.fill');if(c.classList.contains('has_disconnection')&&!fills.length)throw Error('Не вдалося прочитати проміжок.');
   for(var j=0;j<fills.length;j++){var f=fills[j],start=parseFloat(f.style.getPropertyValue('--start')),size=parseFloat(f.style.getPropertyValue('--size'));if(!Number.isFinite(start)||!Number.isFinite(size)||start<0||size<=0||start+size>100.01)throw Error('Невідомий формат часу.');var match=f.className.match(/\bconfirm_(\d+)\b/),code=match?match[1]:'unknown';day.periods.push({start:Math.round(hour*60+start*.6),end:Math.round(hour*60+(start+size)*.6),code:code});}hour++;
  }
  if(table&&(!day||hour!==24))throw Error('Неповна таблиця графіка.');
  days.forEach(function(d){d.periods.sort(function(a,b){return a.start-b.start;});var merged=[];d.periods.forEach(function(p){var last=merged[merged.length-1];if(last&&last.end===p.start&&last.code===p.code)last.end=p.end;else merged.push(p);});d.periods=merged;});
  if(s.observer)s.observer.disconnect();return {ok:true,data:{account:account,queue:queue||(noActiveOutages?'Світло':'Черга не вказана'),message:message,emergency:emergency,noActiveOutages:noActiveOutages,days:days}};
 }catch(e){return {error:e.message||String(e)};}
})()
