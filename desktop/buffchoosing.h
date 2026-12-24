#ifndef BUFFCHOOSING_H
#define BUFFCHOOSING_H

#include <QWidget>
#include <QPointer>
#include <gamewidget.h>
namespace Ui {
class BuffChoosing;
}

class BuffChoosing : public QWidget
{
    Q_OBJECT

public:
    explicit BuffChoosing(GameWidget * parent1,QWidget *parent = nullptr);
    ~BuffChoosing();

private:
    Ui::BuffChoosing *ui;
    // 强化窗口打开时，玩家仍可退出战斗，回调要检查战场窗口是否还在。
    QPointer<GameWidget> parentwidget;
};

#endif
