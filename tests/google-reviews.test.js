import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestGet } from '../functions/api/reviews.js';

test('missing Google configuration returns an honest unavailable state without invented reviews',async()=>{
  const response=await onRequestGet({env:{},request:new Request('https://quanelectrical.com/api/reviews')});
  assert.equal(response.status,503);
  const data=await response.json();
  assert.equal(data.available,false);
  assert.equal(data.reviews.length,0);
  assert.ok(data.googleMapsUrl.startsWith('https://'));
  assert.equal(response.headers.get('Cache-Control'),'no-store');
});

test('Google feed preserves original review text, author attribution and source links',async()=>{
  const original=globalThis.fetch;let sent;
  globalThis.fetch=async(url,options)=>{sent={url,options};return Response.json({displayName:{text:'Quan Electrical'},rating:4.9,userRatingCount:18,googleMapsUri:'https://maps.google.com/?cid=123',reviews:[{name:'places/place/reviews/review',rating:5,text:{text:'Translated text'},originalText:{text:'Original customer words.'},authorAttribution:{displayName:'A Customer',uri:'https://www.google.com/maps/contrib/123'},googleMapsUri:'https://www.google.com/maps/reviews/123',relativePublishTimeDescription:'a week ago'}]})};
  try{
    const response=await onRequestGet({env:{GOOGLE_PLACES_API_KEY:'secret-key',GOOGLE_PLACE_ID:'verified-place'},request:new Request('https://quanelectrical.com/api/reviews')});
    const data=await response.json();
    assert.equal(response.status,200);assert.equal(data.available,true);
    assert.equal(data.rating,4.9);assert.equal(data.reviewCount,18);
    assert.equal(data.reviews[0].quote,'Original customer words.');
    assert.equal(data.reviews[0].author,'A Customer');
    assert.equal(data.reviews[0].authorUrl,'https://www.google.com/maps/contrib/123');
    assert.equal(data.reviews[0].url,'https://www.google.com/maps/reviews/123');
    assert.equal(sent.url,'https://places.googleapis.com/v1/places/verified-place?languageCode=en');
    assert.equal(sent.options.headers['X-Goog-Api-Key'],'secret-key');
    assert.ok(!JSON.stringify(data).includes('secret-key'));
    assert.equal(response.headers.get('Cache-Control'),'no-store');
  }finally{globalThis.fetch=original}
});

test('Google failures never expose credentials or invent a stale rating',async()=>{
  const original=globalThis.fetch;globalThis.fetch=async()=>Response.json({error:{message:'private key secret-key'}},{status:403});
  try{
    const response=await onRequestGet({env:{GOOGLE_PLACES_API_KEY:'secret-key',GOOGLE_PLACE_ID:'verified-place'},request:new Request('https://quanelectrical.com/api/reviews')});
    assert.equal(response.status,503);const data=await response.json();
    assert.equal(data.available,false);assert.equal(data.rating,undefined);
    assert.ok(!JSON.stringify(data).includes('secret-key'));
  }finally{globalThis.fetch=original}
});
