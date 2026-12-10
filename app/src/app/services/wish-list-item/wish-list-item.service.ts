import { Injectable, inject } from '@angular/core';
import { WishListItem } from 'src/app/models/wish-list';
import { Observable } from 'rxjs';
import { AuthService } from '../auth-service/auth.service';

@Injectable({
  providedIn: 'root'
})
export class WishListItemService {

  private auth = inject(AuthService);

  public create(item:WishListItem):Observable<any>{
    return this.auth.request('post','/wishlist/item',item);
  }

  public edit(item:WishListItem):Observable<any>{
    return this.auth.request('patch','/wishlist/item/' + item._id,item);
  }
  
  public get(owner?:string):Observable<any>{
    return owner
      ? this.auth.request('get','/wishlist/item',{owner:owner})
      : this.auth.request('get','/wishlist/item');
  }

  public getSingle(id:string):Observable<any>{
      return this.auth.request('get','/wishlist/item/' + id);
  }

  public delete(id:string):Observable<any>{
    return this.auth.request('delete','/wishlist/item/'+id);
  }

  /** Claims as the logged-in user, or as a guest (with an optional display name) when logged out. */
  public claim(item:WishListItem, guestName?:string):Observable<any>{
    return this.auth.request('patch','/wishlist/item/' + item._id + "/claim",guestName ? {guestName} : {});
  }
  
  public unclaim(item:WishListItem):Observable<any>{
    return this.auth.request('patch','/wishlist/item/' + item._id + "/unclaim",{});
  }
  
  public getClaimed():Observable<any>{
    return this.auth.request('get','/wishlist/item/claimed');
  }

  public purchase(item:WishListItem):Observable<any>{
    return this.auth.request('patch','/wishlist/item/' + item._id + "/purchase",{});
  }
  
  public unPurchase(item:WishListItem):Observable<any>{
    return this.auth.request('patch','/wishlist/item/' + item._id + "/unpurchase",{});
  }
}
