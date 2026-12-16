/**
 * 쿨스팟 비긴즈 의견 설문지: 가상 여행자 50명 응답 자동 제출
 * - 실제 응답이 아니라 연습용 가상 데이터다. 분석 연습이 끝나면 deleteAllTestResponses()로 지울 수 있다.
 * - Apps Script 새 프로젝트에 붙여 넣고 submitFakeResponses를 실행한다.
 */

var TOTAL = 50;
var FORM_ID = '1rItdHEgBB4VWzAQcKEoxca1UKTf8RyNUsIzY530TLfo'; // 쿨스팟 비긴즈 의견 설문지

// 같은 결과가 다시 나오도록 고정된 난수
var seed = 20261216;
function rand() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
function pick(arr) { return arr[Math.floor(rand() * arr.length)]; }
function pickSome(arr, min, max) {
  var copy = arr.slice(), out = [];
  var n = min + Math.floor(rand() * (max - min + 1));
  while (out.length < n && copy.length) out.push(copy.splice(Math.floor(rand() * copy.length), 1)[0]);
  return out;
}

// 보기 문구 (폼과 글자가 똑같아야 한다)
var REL = { local: '제주 도민 (태어났거나 오래 살았음)', mover: '이주민 (1년 이상 거주)', month: '한 달 살기 등 장기 체류 중', visited: '여행으로 방문한 적이 있음', never: '제주에 가 본 적 없음' };
var PLACES = ['관덕정', '향사당', '산지천', '용연계곡 정자', '어영공원'];
var NONE_PLACE = '한 곳도 가 보지 않았음';
var Q4 = ['몰랐던 이야기를 알게 되는 것', '제주에 사는 사람의 시선으로 고른 장소', '비눗방울을 골라 터뜨리는 놀이', '흐린 사진이 선명해지는 순간', '짧고 건조한 에세이의 글맛'];
var Q4_NO = '별로 끌리지 않음';
var Q5 = ['매우 흥미롭다', '흥미롭다', '보통이다', '별로다', '전혀 끌리지 않는다'];
var Q6 = ['역사와 내력', '지금의 모습을 담은 사진', '가는 법과 지도', '근처에서 함께 둘러볼 곳', '직접 가 본 사람의 한마디', '계절·시간대별 추천'];
var Q7 = ['지금처럼 4~8줄, 건조하고 간결한 반말(~다)', '더 짧게, 2~3줄', '더 길고 자세하게', '부드러운 존댓말', '상관없다'];
var Q8 = ['그 장소에 직접 가 본다', '다음에 지나갈 때 한 번 더 돌아본다', '지인에게 링크를 공유한다', '다른 장소도 더 찾아본다', '특별히 하고 싶은 게 없다'];
var Q9 = ['원도심 밖 다른 지역의 장소', '글을 읽어 주는 음성 낭독', '내가 아는 쿨스팟을 제보하는 기능', '다섯 곳을 한 장의 지도에서 보기', '계절별·주제별로 묶은 코스', '예전 사진과 지금 사진 비교'];

// 여행자 유형: 인원, 관계, 연령대, 좋아하는 보기, 자유 의견
var TYPES = [
  { name: '20대 커플', count: 10, rel: [REL.visited, REL.visited, REL.month], age: ['20대'],
    q4: ['비눗방울을 골라 터뜨리는 놀이', '흐린 사진이 선명해지는 순간'], q6: ['지금의 모습을 담은 사진', '계절·시간대별 추천', '근처에서 함께 둘러볼 곳'],
    q8: ['그 장소에 직접 가 본다', '지인에게 링크를 공유한다'], q9: ['계절별·주제별로 묶은 코스', '다섯 곳을 한 장의 지도에서 보기', '원도심 밖 다른 지역의 장소'],
    notes: ['탑동 방파제에서 해 질 녘에 앉아 있던 게 제일 기억에 남아요. 데이트 코스로 묶어 주면 좋겠어요.',
            '용연 구름다리 야경이 예뻤어요. 사진 찍기 좋은 시간대를 알려 주면 좋겠어요.',
            '비눗방울 터뜨리는 게 귀여워요. 둘이 하나씩 골라 보는 재미가 있을 것 같아요.',
            '근처 카페나 밥집도 같이 알려 주면 하루 코스가 될 것 같아요.', ''] },
  { name: '가족 여행', count: 10, rel: [REL.visited, REL.visited, REL.never], age: ['30대', '40대', '40대', '50대'],
    q4: ['몰랐던 이야기를 알게 되는 것', '비눗방울을 골라 터뜨리는 놀이'], q6: ['역사와 내력', '가는 법과 지도', '근처에서 함께 둘러볼 곳'],
    q8: ['그 장소에 직접 가 본다', '다른 장소도 더 찾아본다'], q9: ['글을 읽어 주는 음성 낭독', '다섯 곳을 한 장의 지도에서 보기', '계절별·주제별로 묶은 코스'],
    notes: ['아이와 어영공원 그네를 탔는데 요정상 이야기는 처음 알았어요. 아이용 짧은 설명이 있으면 좋겠어요.',
            '관덕정이 그렇게 오래된 건물인 줄 몰랐어요. 주차 정보도 있으면 좋겠습니다.',
            '유모차로 갈 수 있는지 알려 주면 가족 단위에 도움이 될 것 같아요.',
            '아이가 비눗방울 고르는 걸 좋아할 것 같아요. 글자를 읽어 주는 기능이 있으면 좋겠어요.', ''] },
  { name: '혼자 여행', count: 12, rel: [REL.visited, REL.month, REL.visited], age: ['20대', '30대', '30대', '40대'],
    q4: ['제주에 사는 사람의 시선으로 고른 장소', '짧고 건조한 에세이의 글맛', '몰랐던 이야기를 알게 되는 것'], q6: ['직접 가 본 사람의 한마디', '역사와 내력', '지금의 모습을 담은 사진'],
    q8: ['그 장소에 직접 가 본다', '다른 장소도 더 찾아본다'], q9: ['내가 아는 쿨스팟을 제보하는 기능', '원도심 밖 다른 지역의 장소', '예전 사진과 지금 사진 비교'],
    notes: ['혼자 걷다가 앉아 쉴 수 있는 곳을 더 알려 주면 좋겠어요.',
            '에세이 말투가 담백해서 좋아요. 지금처럼 짧게 유지해 주세요.',
            '산지천 따라 걷다가 바다까지 가는 길이 좋았어요.',
            '관광지 말고 동네 사람이 가는 곳이라 믿음이 가요.',
            '향사당 처마 밑에서 비 피한 적 있는데 그런 곳인 줄 몰랐네요.', ''] },
  { name: '외국인', count: 8, rel: [REL.visited, REL.visited, REL.never, REL.month], age: ['20대', '30대', '20대', '40대'],
    q4: ['몰랐던 이야기를 알게 되는 것', '흐린 사진이 선명해지는 순간'], q6: ['가는 법과 지도', '역사와 내력', '지금의 모습을 담은 사진'],
    q8: ['그 장소에 직접 가 본다', '지인에게 링크를 공유한다'], q9: ['다섯 곳을 한 장의 지도에서 보기', '글을 읽어 주는 음성 낭독', '계절별·주제별로 묶은 코스'],
    notes: ['An English version would be really helpful. I loved the old-town vibe.',
            'Please add how to get there by bus. The bubble idea is cute!',
            '영어나 중국어 설명이 있으면 좋겠어요. 사진이 예뻐요.',
            'I visited Sanjicheon at night, it was beautiful. More hidden spots please.', ''] },
  { name: '도민·이주민', count: 10, rel: [REL.local, REL.local, REL.mover, REL.mover], age: ['20대', '30대', '40대', '50대', '60대 이상'],
    q4: ['제주에 사는 사람의 시선으로 고른 장소', '몰랐던 이야기를 알게 되는 것', '짧고 건조한 에세이의 글맛'], q6: ['역사와 내력', '직접 가 본 사람의 한마디', '계절·시간대별 추천'],
    q8: ['다음에 지나갈 때 한 번 더 돌아본다', '지인에게 링크를 공유한다'], q9: ['내가 아는 쿨스팟을 제보하는 기능', '원도심 밖 다른 지역의 장소', '예전 사진과 지금 사진 비교'],
    notes: ['매일 지나가던 관덕정 이야기를 새로 알게 됐어요. 예전 사진이 있으면 더 좋겠어요.',
            '삼양 검은모래해변 근처 쉼터도 쿨스팟이에요. 제보 기능이 있으면 올리고 싶어요.',
            '용연은 어릴 때부터 가던 곳인데 용연야범은 몰랐어요.',
            '도민 입장에서 반가운 기획이에요. 원도심 다른 골목도 소개해 주세요.', ''] }
];

function buildPersona(type) {
  var rel = pick(type.rel);
  var age = pick(type.age);
  var places;
  if (rel === REL.never) places = [NONE_PLACE];
  else if (rel === REL.local || rel === REL.mover) places = pickSome(PLACES, 3, 5);
  else { places = pickSome(PLACES, 0, 3); if (!places.length) places = [NONE_PLACE]; }

  var q4 = rand() < 0.05 ? [Q4_NO] : pickSome(rand() < 0.7 ? type.q4 : Q4, 1, 2);
  var q5 = pick(rand() < 0.75 ? Q5.slice(0, 2) : Q5.slice(1));
  var q6 = pickSome(rand() < 0.7 ? type.q6 : Q6, 1, 2);
  var q7 = type.name === '외국인' ? pick([Q7[1], Q7[3], Q7[4]]) : pick([Q7[0], Q7[0], Q7[1], Q7[2], Q7[3], Q7[4]]);
  var q8 = rand() < 0.06 ? Q8[4] : pick(type.q8.concat([Q8[1], Q8[3]]));
  var q9 = pickSome(rand() < 0.7 ? type.q9 : Q9, 1, 3);
  var note = rand() < 0.75 ? pick(type.notes) : '';
  return [rel, age, places, q4, q5, q6, q7, q8, q9, note];
}

function submitFakeResponses() {
  var form = FormApp.openById(FORM_ID);
  // 게시 전이거나 응답 받기가 꺼져 있으면 제출이 막힌다
  if (!form.isPublished()) { form.setPublished(true); Logger.log('설문지를 게시했다.'); }
  if (!form.isAcceptingResponses()) { form.setAcceptingResponses(true); Logger.log('응답 받기를 켰다.'); }
  var items = form.getItems().filter(function (it) {
    var t = it.getType();
    return t === FormApp.ItemType.MULTIPLE_CHOICE || t === FormApp.ItemType.CHECKBOX || t === FormApp.ItemType.PARAGRAPH_TEXT || t === FormApp.ItemType.LIST;
  });
  if (items.length !== 10) throw new Error('문항이 10개가 아니라 ' + items.length + '개다. 폼을 확인해 줘.');

  var queue = [];
  TYPES.forEach(function (type) { for (var i = 0; i < type.count; i++) queue.push(type); });
  queue.sort(function () { return rand() - 0.5; });

  var done = 0;
  queue.slice(0, TOTAL).forEach(function (type, n) {
    var answers = buildPersona(type);
    var res = form.createResponse();
    items.forEach(function (item, i) {
      var a = answers[i];
      if (a === '' || a === undefined) return;
      var t = item.getType();
      if (t === FormApp.ItemType.CHECKBOX) {
        if (!Array.isArray(a)) a = [a];
        var cb = item.asCheckboxItem(), ok = false, tries = [a];
        for (var k = a.length - 1; k >= 1; k--) tries.push(a.slice(0, k));
        for (var j = 0; j < tries.length && !ok; j++) {
          try { res.withItemResponse(cb.createResponse(tries[j])); ok = true; if (j > 0) Logger.log('  Q' + (i + 1) + ': ' + a.length + '개 거절 -> ' + tries[j].length + '개로 줄임'); }
          catch (e) { if (j === tries.length - 1) throw new Error('Q' + (i + 1) + ' 실패: ' + e.message); }
        }
      }
      // 폼에서 단일 선택(객관식)으로 만든 문항은 첫 번째 보기 하나만 넣는다
      else if (t === FormApp.ItemType.MULTIPLE_CHOICE) res.withItemResponse(item.asMultipleChoiceItem().createResponse(Array.isArray(a) ? a[0] : a));
      else if (t === FormApp.ItemType.LIST) res.withItemResponse(item.asListItem().createResponse(a));
      else res.withItemResponse(item.asParagraphTextItem().createResponse(a));
    });
    res.submit();
    done++;
    Logger.log((n + 1) + '번 ' + type.name + ' / ' + answers[0] + ' / ' + answers[1]);
  });
  Logger.log('제출 완료: ' + done + '명');
}

// 연습이 끝나면 실행: 이 폼의 응답을 모두 지운다 (실제 응답도 함께 지워지니 주의)
function deleteAllTestResponses() {
  FormApp.openById(FORM_ID).deleteAllResponses();
  Logger.log('응답을 모두 지웠다.');
}
