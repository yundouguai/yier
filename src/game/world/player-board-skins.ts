import type * as THREE from 'three';
import {lineOf,ringColor,type PlayerConfig} from '../constants';
import {createAncientTileTexture,createCellMedallionTexture,createShopMedallionTexture,createFlightTakeoffTexture,createLandingPadTexture,createGoalTriangleTexture,createCrossDangerTexture,createStartPadTexture} from '../textures';

export type PlayerBoardStyle='tile'|'triangle'|'medallion'|'shop'|'flight-top'|'landing'|'goal'|'danger'|'start'|'line'|'body-color'|'body-light'|'takeoff-wood'|'final-line';
export const PLAYER_BOARD_STYLES:PlayerBoardStyle[]=['tile','triangle','medallion','shop','flight-top','landing','goal','danger','start','line','body-color','body-light','takeoff-wood','final-line'];
export interface PlayerBoardSkin {color?:number;roughness?:number;map?:THREE.Texture}
const wood=(hex:number,ratio:number)=>{
  const r=Math.round((hex>>16&255)*(1-ratio)+206*ratio),g=Math.round((hex>>8&255)*(1-ratio)+174*ratio),b=Math.round((hex&255)*(1-ratio)+134*ratio);
  return r<<16|g<<8|b;
};

/** The same source texture functions and material values used by board-ring/buildings. */
export function createPlayerBoardSkin(style:PlayerBoardStyle,player:PlayerConfig,anisotropy:number):PlayerBoardSkin{
  const white=player.key==='yier';
  switch(style){
    case 'tile':return {map:createAncientTileTexture(player.color,false,white,anisotropy),roughness:white?.66:.58};
    case 'triangle':return {color:white?0xe5d6b8:wood(player.color,.24),roughness:white?.66:.58};
    case 'medallion':return {map:createCellMedallionTexture(ringColor(player),false,white,anisotropy)};
    case 'shop':return {map:createShopMedallionTexture(ringColor(player),white,anisotropy)};
    case 'flight-top':return {map:createFlightTakeoffTexture(player,anisotropy)};
    case 'landing':return {map:createLandingPadTexture(player,anisotropy)};
    case 'goal':return {map:createGoalTriangleTexture(player.color,white,anisotropy),roughness:white?.66:.58};
    case 'danger':return {map:createCrossDangerTexture(white,anisotropy)};
    case 'start':return {map:createStartPadTexture(player,anisotropy)};
    case 'line':return {color:lineOf(player)};
    case 'body-color':return {color:player.color};
    case 'body-light':return {color:player.colorLight};
    case 'takeoff-wood':return {color:white?0xd9c6a3:wood(player.color,.24)};
    case 'final-line':return {color:white?0x5e3b24:lineOf(player)};
  }
}

/** Metadata only: native source rendering is unchanged. */
export function tagPlayerBoardMaterial<T extends THREE.Material>(material:T,player:PlayerConfig|null|undefined,style:PlayerBoardStyle):T{
  if(player)Object.assign(material.userData,{playerSlot:player.slotId,playerStyle:style});
  return material;
}
