import acb from '@/assets/banks/acb.svg'
import agribank from '@/assets/banks/agribank.svg'
import bidv from '@/assets/banks/bidv.svg'
import coopbank from '@/assets/banks/coopbank.svg'
import ctg from '@/assets/banks/ctg.svg'
import klb from '@/assets/banks/klb.svg'
import mbb from '@/assets/banks/mbb.svg'
import momo from '@/assets/banks/momo.png'
import msb from '@/assets/banks/msb.svg'
import ocb from '@/assets/banks/ocb.svg'
import shinhan from '@/assets/banks/shinhan.svg'
import stb from '@/assets/banks/stb.svg'
import tcb from '@/assets/banks/tcb.svg'
import tpb from '@/assets/banks/tpb.svg'
import vcb from '@/assets/banks/vcb.svg'
import vpb from '@/assets/banks/vpb.svg'
import zalopay from '@/assets/banks/zalopay.png'

/**
 * The banks payOS pays into, by their Napas code. Logos come from the vnlogos package (MIT); the
 * names are the banks' own.
 */
const BANKS: Record<string, { logo: string; fullName: string }> = {
  '970416': { logo: acb, fullName: 'Ngân hàng TMCP Á Châu' },
  '970418': { logo: bidv, fullName: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam' },
  '970422': { logo: mbb, fullName: 'Ngân hàng TMCP Quân đội' },
  '970424': { logo: shinhan, fullName: 'Ngân hàng TNHH MTV Shinhan Việt Nam' },
  '970426': { logo: msb, fullName: 'Ngân hàng TMCP Hàng Hải Việt Nam' },
  '970432': { logo: vpb, fullName: 'Ngân hàng TMCP Việt Nam Thịnh Vượng' },
  '970436': { logo: vcb, fullName: 'Ngân hàng TMCP Ngoại thương Việt Nam' },
  '970446': { logo: coopbank, fullName: 'Ngân hàng Hợp tác xã Việt Nam' },
  '970448': { logo: ocb, fullName: 'Ngân hàng TMCP Phương Đông' },
  '970452': { logo: klb, fullName: 'Ngân hàng TMCP Kiên Long' },
}

export const bankOf = (bin: string | null) => (bin ? (BANKS[bin] ?? null) : null)

/**
 * Well-known banks and wallets, to show that the app of any Vietnamese bank can pay. The wallets'
 * logos are square; the banks' are wide.
 */
export const BANK_LOGOS: Array<{ name: string; logo: string; square?: boolean }> = [
  { name: 'Vietcombank', logo: vcb },
  { name: 'BIDV', logo: bidv },
  { name: 'VietinBank', logo: ctg },
  { name: 'Agribank', logo: agribank },
  { name: 'Techcombank', logo: tcb },
  { name: 'MB Bank', logo: mbb },
  { name: 'ACB', logo: acb },
  { name: 'VPBank', logo: vpb },
  { name: 'Sacombank', logo: stb },
  { name: 'TPBank', logo: tpb },
  { name: 'MoMo', logo: momo, square: true },
  { name: 'ZaloPay', logo: zalopay, square: true },
]
