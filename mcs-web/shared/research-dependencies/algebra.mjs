import {c,s,r} from './records.mjs';

export const algebra = {
  'group:e':[c('candidate','$','e 是 G 的一个元素，尚未要求它是右单位。')],
  'group:mul':[c('operation','$','指定 G × G → G 的二元运算，两个输入有序。')],
  'group:right-unit':[
    c('product','BLFF','在第一个输入放任意 x，使用给定乘法。','group:mul'),
    c('point','BLA','在第二个输入放同一个 e。','group:e'),
    c('law','B','要求 x ⋆ e 等于原来的 x。','.product .point'),
    c('all','$','同一等式对 G 中每个元素成立。','.law'),
  ],
  'group:left-mul':[
    c('operation','BBFF','把给定二元运算用于两个参数。','group:mul'),
    c('left','BBFA','固定第一个参数 g。'),
    c('vary','BBA','把第二个参数 x 作为自变量。'),
    c('map','$','函数 L_g 把 x 送到 g ⋆ x。','.operation .left .vary'),
  ],
  'group:injective':[
    c('law','L','固定右单位律 ∀x，x ⋆ e = x。','group:right-unit.all'),
    c('g','RBBLL','在左乘定义中代入 g。','group:left-mul.map'),
    c('h','RBBLR','在左乘定义中代入 h。','group:left-mul.map'),
    c('same','RBBL','假定两个左乘函数相同。','.g .h'),
    s('evaluate','RBBL','相等的函数在 e 处取值相等，得到 g ⋆ e = h ⋆ e。此步只需要 e 是元素。','.same group:e'),
    s('left','RBBRL','以 g 实例化右单位律，得到 g ⋆ e = g，代入上式左边。','.evaluate .law'),
    s('right','RBBRR','以 h 实例化右单位律，得到 h ⋆ e = h，代入上式右边。','.evaluate .law'),
    r('equal','RBBR','合并两个等式得到 g = h，所以 g ↦ L_g 单射。','.left .right'),
  ],
};
