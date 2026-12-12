import { Injectable, inject } from '@angular/core';
import { AuthService } from '../auth-service/auth.service';
import { WishList } from 'src/app/models/wish-list';
import { Observable } from 'rxjs';
import { SearchParameter } from 'src/app/models/auth';

@Injectable({
  providedIn: 'root'
})
export class WishListService {

  private auth = inject(AuthService);

  public create(list:WishList):Observable<any>{
    return this.auth.request('post','/wishlist',list);
  }

  public edit(list:WishList):Observable<any>{
    const {name,address,finishDate} = list;
    return this.auth.request('patch','/wishlist/' + list._id,{name,address,finishDate});
  }
  
  public get(params?:SearchParameter):Observable<any>{
    return params
      ? this.auth.request('post','/wishlist/query',params)
      : this.auth.request('post','/wishlist/query');
  }

  /** A list through its share link; works without an account while the owner has link sharing on. */
  public getShared(token:string):Observable<any>{
    return this.auth.request('get','/wishlist/shared/' + encodeURIComponent(token));
  }

  public setVisibility(list:WishList, visibility:'private'|'link'):Observable<any>{
    return this.auth.request('patch','/wishlist/' + list._id,{visibility});
  }

  /** Replaces the share link, so every link handed out before stops working. */
  public regenerateShareToken(list:WishList):Observable<any>{
    return this.auth.request('patch','/wishlist/' + list._id,{regenerateShareToken:true});
  }

  /** Saves the owner's order: the list's saved item ids, in their new order. */
  public reorder(list:WishList, ids:string[]):Observable<any>{
    return this.auth.request('put','/wishlist/'+list._id+'/order',{items:ids});
  }

  public getSingle(id:string):Observable<any>{
      return this.auth.request('get','/wishlist/' + id);
  }

  public delete(id:string):Observable<any>{
    return this.auth.request('delete','/wishlist/'+id);
  }


  public addSubscriber(list:WishList):Observable<any>{
    return this.auth.request('post','/wishlist/'+list._id+'/subscriber',list);
  }

  public deleteSubscriber(list:WishList):Observable<any>{
    return this.auth.request('delete','/wishlist/'+list._id+'/subscriber');
  }
}
