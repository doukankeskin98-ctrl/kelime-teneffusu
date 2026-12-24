import test from 'node:test';import assert from 'node:assert/strict';
import {acceptablePlayerName} from '../lib/game/player-safety.ts';
test('ordinary names of every language are accepted, whatever a part of them looks like',()=>{
 for(const name of ['Doğukan','AMINA','Amina','Dominique','Scunthorpe','Dickinson','Cassandra','Müller','Götz','Hans Götze','José Peña','Conor','Françoise','Epic Pic','Got It','Raf Uçkan','A. B. Ç.','Sikander','Pedro','Peter Pann','Verónica','Computadora','Reputation','Kahraman','Ayşe 34','Gavin','Nicole','Kelimeci 4F2A','Çiçek','Gökçe','Bitez','Analía','İbrahim','Cocktail','Grape','Montenegro','Essex','Nigel','Nigeria','Rio Negro','Gato Negro','P. D. James'])assert.equal(acceptablePlayerName(name),true,name);
});
test('explicit names are refused in every language, also in capitals, with digits, marks or gaps',()=>{
 for(const name of ['orospu','piç','PİÇ','siktir','Yarrak','göt','FUCK','fuuuuck','F.u.c.k','f u c k','n1gg3r','N I G G E R','BITCH','B1TCH','Hitler88','Arschloch','Hurensohn','Wichser','hijo de puta','PUTA','gilipollas','Cabrón','MARICÓN','connard','Enculé','pute','nique ta mere','a$$hole fuck','xX_cunt_Xx','Negro','PD','amk','Yavşak','merde'])assert.equal(acceptablePlayerName(name),false,name);
});
